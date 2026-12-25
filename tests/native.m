// Exercises the shipping bridge code, compiled in place, with fake CLIs.
#include <limits.h>
#define main daybreakMain
#include "../macos/Daybreak.m"
#undef main
static int failures=0;
static void check(BOOL ok,const char *what){printf("%s: %s\n",ok?"PASS":"FAIL",what);if(!ok)failures++;}
static NSString *file(NSString *name){return readText([NSData dataWithContentsOfFile:join(NSHomeDirectory(),name)])?:@"";}
// macOS spells temporary paths as /var and /private/var. Compare real ones.
static NSString *real(NSString *path){char out[PATH_MAX];return realpath(path.fileSystemRepresentation,out)?[NSString stringWithUTF8String:out]:@"";}
static BOOL ranIn(NSString *record,NSString *folder){
    NSString *cwd=[file(record) componentsSeparatedByString:@"\n"][0];
    BOOL same=cwd.length&&[cwd isEqual:real(folder)];
    printf("  %s ran in %s\n",record.UTF8String,same?"the workspace":cwd.UTF8String);return same;
}
int main(void){
    @autoreleasepool {
        prefs=[NSUserDefaults standardUserDefaults];stamps=[NSMutableDictionary dictionary];
        NSString *home=NSHomeDirectory(),*shop=join(home,@"Shop"),*err=nil;
        [prefs setObject:join(home,@"Tasks/Grok") forKey:key(@"folder",1)];
        check(workspaceAllowed(shop),"a project folder is accepted");
        check(workspaceAllowed(join(home,@"Library/CloudStorage/Drive/Shop")),"a synced project folder is accepted");
        NSArray *refused=@[@"",@"Documents",@".secret",@"Library/Notes",@"Tasks",@"Tasks/Grok",@"Missing"];
        BOOL safe=!workspaceAllowed(@"/")&&!workspaceAllowed(@"/usr")&&!workspaceAllowed(home);
        for(NSUInteger i=0;i<refused.count;i++)safe=safe&&!workspaceAllowed(join(home,refused[i]));
        check(safe,"home, system, hidden, library and task folders are refused");
        check(!callCLI(3,NO,@"x",@"edit",&err)&&err.length,"no workspace means no folder access");

        [prefs setObject:shop forKey:@"workspace"];[prefs setObject:@"w1" forKey:@"workspace-id"];
        check([workspaceInfo()[@"name"] isEqual:@"Shop"]&&[workspaceInfo()[@"id"] isEqual:@"w1"],"the selected workspace is reported");
        err=nil;NSDictionary *built=cliReply(3,callCLI(3,NO,@"build",@"edit",&err),&err);
        check(!err&&[built[@"answer"] isEqual:@"codex done"],"Codex completes a workspace turn");
        check(ranIn(@"codex.args",shop)&&strstr(file(@"codex.args").UTF8String,"workspace-write"),"Codex runs inside the workspace sandbox");
        NSDictionary *seen=cliReply(0,callCLI(0,NO,@"review",@"edit",&err),&err);
        check(!err&&[seen[@"answer"] isEqual:@"claude saw codex: yes"],"Claude sees the files Codex created");
        check(ranIn(@"claude.args",shop),"Claude runs inside the workspace");
        NSArray *args=[file(@"claude.args") componentsSeparatedByString:@"\n"];
        id settings=nil;for(NSUInteger i=0;i+1<args.count;i++)if([args[i] isEqual:@"--settings"])settings=decode(bytes(args[i+1]));
        check([settings[@"sandbox"][@"enabled"] boolValue]&&[settings[@"sandbox"][@"failIfUnavailable"] boolValue]&&![settings[@"sandbox"][@"allowUnsandboxedCommands"] boolValue],"Claude commands stay sandboxed");
        callCLI(0,NO,@"plan",@"read",&err);
        check(!err&&!strstr(file(@"claude.args").UTF8String,"Bash")&&!strstr(file(@"claude.args").UTF8String,"acceptEdits"),"planning has read access only");
        callCLI(3,NO,@"chat",@"",&err);
        check(!err&&!ranIn(@"codex.args",shop)&&strstr(file(@"codex.args").UTF8String,"read-only"),"plain chat stays outside the workspace");

        NSDictionary *counts=measures(@{@"input_tokens":@3,@"output_tokens":@4,@"plan_remaining_tokens":@1500,@"unknown":@"ignored"});
        check([counts[@"plan_remaining_tokens"] integerValue]==1500&&!counts[@"unknown"],"only explicit provider counters pass the bridge");
        readMuseLimits(@"5-hour window: 9.5% used\nWeekly: 65% remaining\nContext: 81% used");
        NSArray *windows=savedLimits(2)[@"windows"];
        check(windows.count==2&&[windows[0][@"used"] doubleValue]==9.5&&[windows[1][@"used"] integerValue]==35,"labelled Muse windows stay distinct");
        readMuseLimits(@"Weekly: 70%\nContext 5-hour: 44% used\nWeekly: -1% left\n5h: 120% used");
        check(!savedLimits(2),"ambiguous or invalid Muse readings clear old balances");
        check([limitWindow(@"Test",99.7,nil)[@"used"] doubleValue]<100,"a partially used window is not marked full");
        // Limits come from the providers. Nothing is estimated.
        NSDictionary *all=capacity(),*c=all[@"0"],*x=all[@"3"];
        check([c[@"windows"] count]==1&&[c[@"windows"][0][@"used"] integerValue]==15&&![c[@"limited"] boolValue],"Claude limits are read and expired windows are dropped");
        check([x[@"windows"] count]==2&&[x[@"windows"][0][@"used"] integerValue]==42&&[x[@"windows"][0][@"name"] isEqual:@"5-hour"]&&[x[@"windows"][1][@"name"] isEqual:@"Weekly"]&&![x[@"limited"] boolValue],"Codex limits are read without a model turn");
        check(!all[@"1"]&&!all[@"2"],"desks that report no limits stay unknown");
        [files() createFileAtPath:join(home,@"claude.full") contents:bytes(@"") attributes:nil];
        [files() createFileAtPath:join(home,@"codex.full") contents:bytes(@"") attributes:nil];
        err=nil;callCLI(0,NO,@"x",@"",&err);
        check([err hasPrefix:@"Limit reached"]&&[savedLimits(0)[@"limited"] boolValue]&&[savedLimits(0)[@"resetsAt"] integerValue]>0,"an exhausted Claude plan is identified with its reset time");
        err=nil;callCLI(3,NO,@"x",@"edit",&err);
        check([err hasPrefix:@"Limit reached"]&&[savedLimits(3)[@"limited"] boolValue],"an exhausted Codex plan is identified");
        [files() removeItemAtPath:join(home,@"codex.full") error:NULL];
        [files() createFileAtPath:join(home,@"codex.broken") contents:bytes(@"") attributes:nil];
        err=nil;callCLI(3,NO,@"x",@"",&err);
        check(err.length&&![err hasPrefix:@"Limit reached"],"other failures are not reported as limits");
        NSDictionary *read=threadPosts(bytes(@"[{\"body\":\"**Muse: PASS**\",\"created_at\":\"2026-01-01T00:00:00Z\",\"issue_url\":\"https://api.github.com/repos/x/y/issues/1\",\"user\":{\"login\":\"" THREAD_OWNER @"\"}},{\"body\":\"ALERT\",\"created_at\":\"2026-01-01T00:00:01Z\",\"user\":{\"login\":\"stranger\"}},{\"body\":\"**Codex: other issue**\",\"created_at\":\"2026-01-01T00:00:02Z\",\"issue_url\":\"https://api.github.com/repos/x/y/issues/11\",\"user\":{\"login\":\"" THREAD_OWNER @"\"}},{\"body\":null,\"user\":null}]"),200);
        check([read[@"items"] count]==1&&[read[@"items"][0][@"body"] isEqual:@"**Muse: PASS**"],"the GitHub thread keeps the owner's posts on one issue only");
        check(!threadPosts(bytes(@"{\"message\":\"limit\"}"),403)&&!threadPosts(bytes(@"{}"),200),"a refused thread request is an error");
        // A desk's own character is kept, returned and removed. Other files are refused.
        store=join(home,@"Projects.json");
        [files() createDirectoryAtPath:join(home,@"Characters") withIntermediateDirectories:YES attributes:nil error:NULL];
        NSString *looks=characterFile(2);NSData *body=bytes(@"glTF rest of a character file, long enough");
        __block NSDictionary *got=nil;__block NSString *problem=nil;
        Reply note=^(id value,NSString *e){got=value;problem=e;};
        DaybreakDelegate *app=[DaybreakDelegate new];
        NSDictionary *(^ask)(NSString *)=^(NSString *op){return @{@"action":@"character",@"params":@{@"seat":@2,@"op":op}};};
        [app handle:ask(@"load") reply:note];
        check(!problem&&got&&!got[@"body"],"a desk without its own character says so");
        [files() createFileAtPath:looks contents:body attributes:nil];
        [app handle:ask(@"load") reply:note];
        check(!problem&&[got[@"body"] isEqual:[body base64EncodedStringWithOptions:0]],"a desk's own character is read back");
        [app handle:ask(@"keep") reply:note];
        check(problem.length&&[files() fileExistsAtPath:looks],"nothing is saved without a chosen file");
        struct stat home700;
        check([privateDirectory(@"Characters") isEqual:join(home,@"Characters")]&&!stat(join(home,@"Characters").fileSystemRepresentation,&home700)&&(home700.st_mode&0777)==0700,"the characters folder is private");
        [app handle:ask(@"discard") reply:note];
        check(!problem&&[files() fileExistsAtPath:looks],"dropping a bad choice keeps the current character");
        [app handle:ask(@"clear") reply:note];
        check(!problem&&![files() fileExistsAtPath:looks],"the original character can be restored");
        [files() createFileAtPath:looks contents:bytes(@"not a character file at all, just text") attributes:nil];
        [app handle:ask(@"load") reply:note];
        check(problem.length&&!got,"a file that is not a character is refused");
        // Grok Build and Muse Code answer from their own formats.
        [prefs removeObjectForKey:key(@"folder",1)];
        check([mode(1) isEqual:@"cli"]&&[connection(1)[@"mode"] isEqual:@"manual"],"Grok Build without a sign-in is not shown as connected");
        [files() createDirectoryAtPath:join(home,@".grok") withIntermediateDirectories:YES attributes:nil error:NULL];
        [files() createFileAtPath:join(home,@".grok/auth.json") contents:bytes(@"{\"user\":{}}") attributes:nil];
        check([connection(1)[@"mode"] isEqual:@"cli"],"a signed-in Grok Build is connected");
        err=nil;NSDictionary *grok=cliReply(1,callCLI(1,NO,@"hello grok",@"",&err),&err);
        check(!err&&[grok[@"answer"] isEqual:@"grok read: hello grok"]&&[grok[@"usage"][0][@"output_tokens"] integerValue]==2,"Grok Build receives the message and its answer is read");
        check(strstr(file(@"grok.args").UTF8String,"web_search")&&!strstr(file(@"grok.args").UTF8String,"hello grok"),"Grok chat keeps the message out of the process list");
        err=nil;check(!callCLI(1,NO,@"x",@"edit",&err)&&err.length,"Grok Build gets no workspace access");
        [files() createFileAtPath:join(home,@"grok.out") contents:bytes(@"") attributes:nil];
        err=nil;callCLI(1,NO,@"x",@"",&err);
        check([err hasPrefix:@"Sign-in needed. Grok Build"],"an expired sign-in says so");
        check(![mode(2) isEqual:@"cli"],"Muse Code is never used unless it was chosen");
        [prefs setBool:YES forKey:key(@"direct",2)];
        err=nil;NSDictionary *muse=cliReply(2,callCLI(2,NO,@"hello muse",@"",&err),&err);
        check(!err&&[muse[@"answer"] isEqual:@"muse read: hello muse"]&&[muse[@"usage"][0][@"input_tokens"] integerValue]==5,"Muse Code receives the message and its answer is read");
        check([connection(2)[@"mode"] isEqual:@"cli"],"a signed-in Muse Code is connected");
        check(!strstr(file(@"tools.env").UTF8String,"PAID"),"paid keys never reach the tools");
        limitError(2);
        NSDictionary *refusedMuse=savedLimits(2);
        readMuseLimits(@"Weekly: 97% used");
        check([savedLimits(2)[@"limited"] boolValue]&&[savedLimits(2)[@"at"] isEqual:refusedMuse[@"at"]],"a Muse probe cannot clear or prolong a refusal");
        NSString *oldLogin=loginID(0),*connectedLogin=loginID(3),*museLogin=loginID(2);
        saveLimits(0,@[],YES,nil);saveLimits(3,@[],YES,nil);
        NSDictionary *reports=@{@"0":@{@"mode":@"manual"},@"1":@{@"mode":@"cli"},@"2":@{@"mode":@"manual"},@"3":@{@"mode":@"cli"}};
        prepareSetup(NO,reports);
        check(!savedLimits(0)&&![oldLogin isEqual:loginID(0)]&&[loginID(3) isEqual:connectedLogin]&&[savedLimits(3)[@"limited"] boolValue],"setup renews only missing sign-ins");
        check([loginID(2) isEqual:museLogin]&&[savedLimits(2)[@"limited"] boolValue],"default setup does not touch Muse");
        prepareSetup(YES,reports);
        check(!savedLimits(2)&&![loginID(2) isEqual:museLogin]&&[loginID(3) isEqual:connectedLogin],"four-tool setup resets the missing Muse account");
        // The Grok Bot routine address and key.
        store=join(home,@"Projects.json");
        check(wakeAddress(@"https://api.grok.com/hook/1")&&!wakeAddress(@"http://api.grok.com/x")&&!wakeAddress(@"https://grok.com@evil.example/x")&&!wakeAddress(@"https://notgrok.com/x")&&!wakeAddress(@"https://me:pw@grok.com/x")&&!wakeAddress(@"https://grok.com:8443/x")&&!wakeAddress(@"https://grok.com/x?to=1")&&!wakeAddress(@"https://grok.com/x#a")&&!wakeAddress(@"https://grok.com/"),"only the provider's own address is accepted");
        check(!wakeSettings()&&writePrivate(encode(@{@"url":@"https://api.grok.com/hook/1",@"key":@"k"}),wakeFile())&&wakeSettings(),"the routine is stored in a private file");
        struct stat wm;check(!lstat(wakeFile().fileSystemRepresentation,&wm)&&(wm.st_mode&0777)==0600,"only the owner can read the routine key");
        NSTask *stuck=[NSTask new];stuck.executableURL=[NSURL fileURLWithPath:@"/bin/bash"];
        stuck.arguments=@[@"-c",@"trap '' TERM; while :; do sleep 1; done"];
        [stuck launchAndReturnError:NULL];usleep(300000);stopTask(stuck);
        check(!stuck.isRunning,"a tool that ignores the stop request is ended before the next turn");
    }
    return failures?1:0;
}
