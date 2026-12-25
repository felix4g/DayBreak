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
    }
    return failures?1:0;
}
