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
        NSDictionary *read=threadPosts(bytes(@"[{\"body\":\"**Muse: PASS**\",\"created_at\":\"2026-01-01T00:00:00Z\",\"user\":{\"login\":\"" THREAD_OWNER @"\"}},{\"body\":\"ALERT\",\"created_at\":\"2026-01-01T00:00:01Z\",\"user\":{\"login\":\"stranger\"}},{\"body\":null,\"user\":null}]"),200);
        check([read[@"items"] count]==1&&[read[@"items"][0][@"body"] isEqual:@"**Muse: PASS**"],"the GitHub thread keeps the owner's posts only");
        check(!threadPosts(bytes(@"{\"message\":\"limit\"}"),403)&&!threadPosts(bytes(@"{}"),200),"a refused thread request is an error");
        NSTask *stuck=[NSTask new];stuck.executableURL=[NSURL fileURLWithPath:@"/bin/bash"];
        stuck.arguments=@[@"-c",@"trap '' TERM; while :; do sleep 1; done"];
        [stuck launchAndReturnError:NULL];usleep(300000);stopTask(stuck);
        check(!stuck.isRunning,"a tool that ignores the stop request is ended before the next turn");
    }
    return failures?1:0;
}
