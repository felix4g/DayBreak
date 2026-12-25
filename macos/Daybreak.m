#import "CocoaAPI.h"
#include <stdio.h>
#include <errno.h>
#include <math.h>

static NSWindow *mainWindow;
static WKWebView *office;
static NSInteger jobs = 0;
static BOOL active[4] = {};
static NSUserDefaults *prefs;
static NSMutableDictionary *stamps;
static NSString *store, *document;
static const NSUInteger utf8 = 4;
static NSString *str(id x) {return [x isKindOfClass:[NSString class]]?x:@"";}
static NSString *join(NSString *dir,NSString *name){return [dir stringByAppendingPathComponent:name];}
static NSData *bytes(NSString *s){return [s dataUsingEncoding:utf8];}
static NSString *readText(NSData *data){return data?[[NSString alloc]initWithData:data encoding:utf8]:nil;}
static BOOL hasText(NSString *s,const char *needle){return s.length && s.UTF8String && needle && strstr(s.UTF8String,needle);}
static NSUInteger textBytes(NSString *s){return s.UTF8String?(NSUInteger)strlen(s.UTF8String):0;}
static NSString *textFromByte(NSString *s,NSUInteger start){
    const char *u=s.UTF8String;NSUInteger n=textBytes(s);
    if(!u||start>=n)return @"";
    return [NSString stringWithUTF8String:u+start]?:@"";
}
static NSString *clipText(NSString *s,NSUInteger maxBytes){
    const char *u=s.UTF8String;NSUInteger n=textBytes(s);
    if(!u||n<=maxBytes)return s?:@"";
    char *buf=malloc(maxBytes+1);if(!buf)return s;
    memcpy(buf,u,maxBytes);buf[maxBytes]=0;
    NSString *out=[NSString stringWithUTF8String:buf];free(buf);
    return out?:s;
}
static void emitStream(NSInteger seat,NSString *chunk,BOOL isErr){
    if(!office||!chunk.length)return;
    NSDictionary *payload=@{@"seat":@(seat),@"chunk":chunk,@"stderr":@(isErr)};
    NSString *json=readText(encode(payload));
    if(!json.length)return;
    NSString *js=[NSString stringWithFormat:@"window.daybreakStream&&window.daybreakStream(%@)",json];
    dispatch_async(dispatch_get_main_queue(),^{
        [office evaluateJavaScript:js completionHandler:nil];
    });
}
static NSFileManager *files(void){return [NSFileManager defaultManager];}
static NSString *key(NSString *purpose, NSInteger n){return [NSString stringWithFormat:@"%@-%ld",purpose,(long)n];}
static NSData *encode(id x){return [NSJSONSerialization dataWithJSONObject:x options:0 error:NULL];}
static id decode(NSData *data){return data?[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL]:nil;}
#include "Recovery.h"
static NSString *env(NSString *k){return [NSProcessInfo processInfo].environment[k];}
static void warning(NSString *title,NSString *note){
    NSAlert *alert=[NSAlert new];alert.messageText=title;alert.informativeText=note;
    [alert addButtonWithTitle:@"OK"]; [alert runModal];
}
static BOOL confirmQuit(void){
    if (!jobs) return YES;
    NSAlert *alert=[NSAlert new];alert.messageText=@"Work is still running";
    alert.informativeText=@"Closing Daybreak now could leave a request unfinished. Providers may still process work already sent.";
    [alert addButtonWithTitle:@"Keep working"]; [alert addButtonWithTitle:@"Quit"];
    return [alert runModal]==1001;
}
static NSString *folderFor(NSInteger n){ return [prefs stringForKey:key(@"folder",n)]; }
#include "Workspace.h"
static NSString *apiKey(NSInteger n){return env(n==1?@"XAI_API_KEY":@"MODEL_API_KEY");}
static NSString *cliName(NSInteger n){return n==0?@"claude":@"codex";}
static NSArray *binPaths(void){
    NSMutableArray *paths=[NSMutableArray array];
    NSArray *base=@[@"~/.local/bin",@"~/.volta/bin",@"~/.npm-global/bin",@"~/.bun/bin",@"~/.asdf/shims",
        @"/opt/homebrew/bin",@"/usr/local/bin",@"/usr/bin",@"/bin",@"/usr/sbin",@"/sbin"];
    for(NSUInteger i=0;i<base.count;i++) [paths addObject:[base[i] stringByExpandingTildeInPath]];
    NSString *node=join(NSHomeDirectory(),@".nvm/versions/node");
    NSArray *versions=[[files() contentsOfDirectoryAtPath:node error:NULL] sortedArrayUsingSelector:@selector(localizedStandardCompare:)];
    for(NSUInteger i=versions.count;i>0;i--) if([versions[i-1] hasPrefix:@"v"])[paths addObject:join(join(node,versions[i-1]),@"bin")];
    NSArray *more=[env(@"PATH") componentsSeparatedByString:@":"];
    for(NSUInteger i=0;i<more.count;i++) if([more[i] hasPrefix:@"/"])[paths addObject:more[i]];
    return paths;
}
static NSString *findCLI(NSInteger n){
    NSArray *paths=binPaths();
    for(NSUInteger i=0;i<paths.count;i++){
        NSString *p=join(paths[i],cliName(n));struct stat st;
        if([files() isExecutableFileAtPath:p] && stat(p.fileSystemRepresentation,&st)==0 && S_ISREG(st.st_mode))return p;
    }
    return nil;
}
static NSString *mode(NSInteger n){
    if([prefs boolForKey:key(@"manual",n)])return @"manual";
    if(n==0||n==3)return findCLI(n)?@"cli":@"manual";
    if(folderFor(n).length)return @"folder";
    if([env(@"DAYBREAK_MODEL_APIS") isEqualToString:@"1"] && apiKey(n).length)return @"api";
    return @"manual";
}
// The local tools use their own sign-ins. Keys never reach them.
static NSDictionary *cliEnvironment(void){
    NSMutableDictionary *e=[[NSProcessInfo processInfo].environment mutableCopy];
    NSArray *keys=@[@"OPENAI_API_KEY",@"ANTHROPIC_API_KEY",@"XAI_API_KEY",@"MODEL_API_KEY",@"CLAUDECODE",@"ANTHROPIC_API_KEY_FD",@"ANTHROPIC_AUTH_TOKEN",@"OPENAI_BASE_URL",@"ANTHROPIC_BASE_URL",@"CLAUDE_CODE_USE_BEDROCK",@"CLAUDE_CODE_USE_VERTEX",@"CLAUDE_CODE_USE_FOUNDRY",@"CODEX_API_KEY"];
    for(NSUInteger i=0;i<keys.count;i++) [e removeObjectForKey:keys[i]];
    e[@"PATH"]=[binPaths() componentsJoinedByString:@":"];
    e[@"CLAUDE_CODE_SKIP_PROMPT_HISTORY"]=@"1";e[@"NO_COLOR"]=@"1";
    return e;
}
// Return only when the tool has exited, so the next desk never shares the
// workspace with one that is still writing.
static void stopTask(NSTask *cli){
    if(cli.isRunning)[cli terminate];
    for(int i=0;i<50&&cli.isRunning;i++)usleep(100000);
    if(cli.isRunning)kill(cli.processIdentifier,SIGKILL);
    [cli waitUntilExit];
}
static NSTask *working[4];
#include "Capacity.h"
static NSDictionary *cliReply(NSInteger n,NSString *text,NSString **error);
// access is empty for an isolated text turn, or read / edit in the workspace.
static NSString *callCLI(NSInteger n,BOOL probe,NSString *prompt,NSString *access,NSString **err){
    NSString *shared=nil;BOOL edit=[access isEqualToString:@"edit"];
    if(access.length && !(shared=workspacePath())){*err=@"The shared workspace is unavailable. Choose it again in Connections.";return nil;}
    NSString *cmd=findCLI(n);
    if(!cmd){*err=@"The command-line tool could not be found. Check Connections.";return nil;}
    NSString *tmp=join(NSTemporaryDirectory(),[NSUUID UUID].UUIDString);
    if(![files() createDirectoryAtPath:tmp withIntermediateDirectories:NO attributes:nil error:NULL]){
        *err=@"Could not open a temporary workspace.";return nil;
    }
    NSString *source=join(tmp,@"input"), *dest=join(tmp,@"reply"), *diag=join(tmp,@"stderr"), *wd=join(tmp,@"work");
    NSString *answer=nil;
    @try {
        BOOL ok=[files() createDirectoryAtPath:wd withIntermediateDirectories:NO attributes:nil error:NULL]
          &&[files() createFileAtPath:source contents:bytes(prompt) attributes:nil]
          &&[files() createFileAtPath:dest contents:bytes(@"") attributes:nil]
          &&[files() createFileAtPath:diag contents:bytes(@"") attributes:nil];
        if(!ok){*err=@"Could not create the request files."; return nil;}
        NSFileHandle *input=[NSFileHandle fileHandleForReadingAtPath:source];
        NSFileHandle *output=[NSFileHandle fileHandleForWritingAtPath:dest];
        NSFileHandle *errors=[NSFileHandle fileHandleForWritingAtPath:diag];
        if(!input||!output||!errors){*err=@"Could not access the request files.";return nil;}
        NSTask *cli=[NSTask new];cli.executableURL=[NSURL fileURLWithPath:cmd];
        cli.currentDirectoryURL=[NSURL fileURLWithPath:shared?:wd];
        if(probe)cli.arguments=n==0?@[@"auth",@"status"]:@[@"login",@"status"];
        else if(shared)cli.arguments=workspaceArguments(n,edit);
        else cli.arguments=n==0?
           @[@"-p",@"--output-format",@"stream-json",@"--verbose",@"--tools",@"",@"--strict-mcp-config",@"--no-session-persistence"]:
           @[@"exec",@"--json",@"--ephemeral",@"--skip-git-repo-check",@"--sandbox",@"read-only",@"--ignore-user-config",@"-"];
        cli.environment=cliEnvironment();cli.standardInput=input;cli.standardOutput=output;cli.standardError=errors;
        BOOL launched=[cli launchAndReturnError:NULL];[input closeFile];[output closeFile];[errors closeFile];
        if(!launched){*err=@"Could not launch the tool. Check the installation and sign in.";return nil;}
        if(!probe)@synchronized(stamps){working[n]=cli;}
        int remaining=probe?120:shared?18000:3000;
        NSUInteger seen=0, seenErr=0;
        while(cli.isRunning && remaining-->0){
            usleep(100000);
            NSString *partial=readText([NSData dataWithContentsOfFile:dest]);
            NSUInteger now=textBytes(partial);
            if(now>seen){emitStream(n,textFromByte(partial,seen),NO);seen=now;}
            NSString *partialErr=readText([NSData dataWithContentsOfFile:diag]);
            NSUInteger nowErr=textBytes(partialErr);
            if(nowErr>seenErr){emitStream(n,textFromByte(partialErr,seenErr),YES);seenErr=nowErr;}
        }
        if(cli.isRunning){
            stopTask(cli);*err=@"The tool took too long to reply. Check its sign-in or use an app handoff.";return nil;
        }
        [cli waitUntilExit];
        NSString *stderrText=readText([NSData dataWithContentsOfFile:diag])?:@"";
        if(textBytes(stderrText)>seenErr)emitStream(n,textFromByte(stderrText,seenErr),YES);
        if(cli.terminationStatus!=0&&!probe){
            // A failed turn can still carry its reason and the plan windows.
            NSString *why=nil;cliReply(n,readText([NSData dataWithContentsOfFile:dest])?:@"",&why);
            if([why hasPrefix:@"Limit reached"]){*err=why;return nil;}
        }
        if(cli.terminationStatus!=0){
            NSString *detail=stderrText.length?stderrText:@"Check the tool version, sign-in and quota, or paste an app reply.";
            *err=[NSString stringWithFormat:@"%@ exited with code %d. %@",cliName(n),cli.terminationStatus,clipText(detail,1200)];
            return nil;
        }
        answer=probe?@"OK":readText([NSData dataWithContentsOfFile:dest]);
        if(!probe && stderrText.length && !answer.length){*err=stderrText;return nil;}
    } @finally {
        if(!probe)@synchronized(stamps){working[n]=nil;}
        [files() removeItemAtPath:tmp error:NULL];
    }
    return answer;
}
// Keep only the deliverable and the provider's token fields. Never send the
// CLI stream, tool events, credentials or intermediate reasoning to WebKit.
static NSDictionary *measures(id raw) {
    NSMutableDictionary *out=[NSMutableDictionary dictionary];
    if(![raw isKindOfClass:[NSDictionary class]])return out;
    NSArray *fields=@[@"input_tokens",@"output_tokens",@"total_tokens",@"cached_input_tokens",
        @"cache_creation_input_tokens",@"cache_read_input_tokens",@"prompt_tokens",@"completion_tokens"];
    for(NSUInteger i=0;i<fields.count;i++){
        id value=raw[fields[i]];
        if([value isKindOfClass:[NSNumber class]])out[fields[i]]=value;
    }
    return out;
}
static NSDictionary *cliReply(NSInteger n,NSString *text,NSString **error){
    NSString *answer=nil;NSMutableArray *usage=[NSMutableArray array];
    if(n==0){
        NSArray *lines=[text componentsSeparatedByString:@"\n"];
        BOOL refused=NO;
        for(NSUInteger j=0;j<lines.count;j++){
            NSDictionary *event=dictOf(decode(bytes(lines[j])));
            if([event[@"type"] isEqual:@"rate_limit_event"])readClaudeLimits(dictOf(event[@"rate_limit_info"]));
            if(![event[@"type"] isEqual:@"result"])continue;
            if([event[@"is_error"] boolValue]){refused=limitText(str(event[@"result"]));continue;}
            answer=str(event[@"result"]);
            [usage addObject:measures(event[@"usage"])];
        }
        if(!answer.length&&refused){*error=limitError(n);return nil;}
    }else if(n==3){
        NSArray *lines=[text componentsSeparatedByString:@"\n"];
        BOOL complete=NO;
        for(NSUInteger j=0;j<lines.count;j++){
            NSDictionary *event=decode(bytes(lines[j]));
            if(![event isKindOfClass:[NSDictionary class]])continue;
            if([event[@"type"] isEqual:@"turn.failed"]){
                NSString *why=str(dictOf(event[@"error"])[@"message"]);
                *error=limitText(why)?limitError(n):@"Codex could not complete the turn.";return nil;}
            if([event[@"type"] isEqual:@"item.completed"] && [event[@"item"][@"type"] isEqual:@"agent_message"])
                answer=str(event[@"item"][@"text"]);
            if([event[@"type"] isEqual:@"turn.completed"]){
                [usage addObject:measures(event[@"usage"])];complete=YES;
            }
        }
        if(!complete)answer=nil;
    }
    if(!answer.length || answer.length>64000){*error=@"Check the CLI version and sign-in. No completed reply under 64,000 characters was found.";return nil;}
    return @{@"answer":answer,@"usage":usage};
}
// Link only the two exact task directories. A chooser avoids guessing which
// Drive account the owner wants or enumerating the rest of the disk.
static BOOL pairDrive(NSString **err) {
    NSOpenPanel *panel=[NSOpenPanel openPanel];
    panel.message=@"Select My Drive in Google Drive for desktop, containing Daybreak Grok Bot and Daybreak Muse. Only these two subfolders will be linked.";
    panel.canChooseDirectories=YES;panel.canChooseFiles=NO;panel.allowsMultipleSelection=NO;
    panel.canCreateDirectories=NO;panel.prompt=@"Link both folders";
    if([panel runModal]!=1){*err=@"Linking canceled. Existing connections are unchanged.";return NO;}
    NSString *parent=panel.URL.path.stringByResolvingSymlinksInPath;
    if(!parent.length){*err=@"Select the folder containing both Daybreak folders.";return NO;}
    NSArray *paths=@[join(parent,@"Daybreak Grok Bot"),join(parent,@"Daybreak Muse")];
    struct stat meta[2];
    for(int j=0;j<2;j++){
        NSString *folder=paths[j];
        if(lstat(folder.fileSystemRepresentation,&meta[j])||!S_ISDIR(meta[j].st_mode)
            ||access(folder.fileSystemRepresentation,R_OK|W_OK|X_OK)!=0){
            *err=@"Choose My Drive with both Daybreak Grok Bot and Daybreak Muse visible and writable. Check Drive sync, or select each folder separately.";return NO;
        }
    }
    if(meta[0].st_dev==meta[1].st_dev&&meta[0].st_ino==meta[1].st_ino){*err=@"The two desks require distinct folders.";return NO;}
    for(int j=0;j<2;j++){
        if(![paths[j] isEqual:folderFor(j+1)]){
            [prefs setObject:paths[j] forKey:key(@"folder",j+1)];
            [prefs setObject:[NSUUID UUID].UUIDString forKey:key(@"binding",j+1)];
        }
        [prefs setBool:NO forKey:key(@"manual",j+1)];
    }
    return YES;
}
// Only recognize the small, prescribed onboarding assignment. Never read
// arbitrary folder text into a provider prompt or treat it as a credential.
static NSString *setupTicket(NSInteger n) {
    NSString *folder=folderFor(n);
    if(!folder.length||(n!=1&&n!=2))return @"";
    NSArray *entries=[files() contentsOfDirectoryAtPath:folder error:NULL];
    const char *prefix=n==1?"# Daybreak connection test for Grok Bot\n":"# Daybreak connection test for Muse\n";
    for(NSUInteger j=0;j<entries.count;j++){
        NSString *name=entries[j];
        if(name.length!=36||![name hasSuffix:@".task.md"]||strspn(name.UTF8String,"0123456789abcdef")!=28)continue;
        int fd=open(join(folder,name).fileSystemRepresentation,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
        if(fd<0)continue;
        char buf[1024];struct stat st;
        ssize_t len=(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size<1024)?read(fd,buf,1023):-1;
        close(fd);
        if(len<1)continue;buf[len]=0;
        if(!strncmp(buf,prefix,strlen(prefix))&&strstr(buf,"This test contains no project data.")){
            char ticket[29];memcpy(ticket,name.UTF8String,28);ticket[28]=0;
            return [NSString stringWithUTF8String:ticket];
        }
    }
    return @"";
}

static NSDictionary *connection(NSInteger n){
    NSString *kind=mode(n),*folder=folderFor(n);
    if([kind isEqualToString:@"folder"]){
        NSString *name=folder.lastPathComponent;
        return @{@"mode":kind,@"label":[@"Sync folder · " stringByAppendingString:name],@"folder":name,@"binding":[prefs stringForKey:key(@"binding",n)]?:name,
        @"info":@"Assignments are written to the selected folder. Set up the agent to read and reply there. Folder selection alone does not connect an account."};
    }
    if([kind isEqualToString:@"cli"]){
        NSString *error=nil;
        if(callCLI(n,YES,@"",@"",&error))return @{@"mode":kind,@"label":n==0?@"Claude Code":@"Codex CLI",
           @"info":@"Signed in on this Mac. Daybreak uses the installed tool and its existing plan limits."};
        return @{@"mode":@"manual",@"label":@"Sign-in unverified",@"info":n==0?@"Sign in to Claude Code and check connections again.":@"Sign in to the Codex CLI and check connections again."};
    }
    if([kind isEqualToString:@"api"])return @{@"mode":kind,@"label":n==1?@"Grok model API":@"Muse Spark API",
       @"info":@"Using separate developer API access. Provider charges may apply. No consumer app history is shared."};
    NSString *info=@"Copy assignments to the app and paste the replies here.";
    if((n==0||n==3)&&![prefs boolForKey:key(@"manual",n)])info=[NSString stringWithFormat:@"The %@ tool was not found. Install the CLI or use the app handoff.",cliName(n)];
    return @{@"mode":@"manual",@"label":@"App handoff",@"info":info};
}
static void reportConnections(Reply reply){
    dispatch_group_t grp=dispatch_group_create();
    NSMutableDictionary *reports=[NSMutableDictionary dictionary];
    for(NSInteger i=0;i<4;i++){
        dispatch_group_async(grp, dispatch_get_global_queue(0,0), ^{
            @autoreleasepool {
                NSDictionary *record=nil;
                @try {record=connection(i);}
                @catch(id problem){record=@{@"mode":@"manual",@"label":@"Check tool",@"info":@"Connection check failed. Use a manual handoff."};}
                @synchronized(reports){reports[@(i).stringValue]=record;}
            }
        });
    }
    dispatch_group_notify(grp,dispatch_get_main_queue(),^{
        reports[@"workspace"]=workspaceInfo();reply([reports copy],nil);
    });
}
static NSDictionary *dispatchFile(NSInteger n,NSString *prompt,NSString **error){
    NSString *folder=folderFor(n);char ticket[29];unsigned char idBytes[14];arc4random_buf(idBytes,14);
    for(int i=0;i<14;i++)snprintf(&ticket[2*i],3,"%02x",idBytes[i]);
    NSString *job=[NSString stringWithUTF8String:ticket];
    if(folder.length && [bytes(prompt) writeToFile:join(folder,[job stringByAppendingString:@".task.md"]) atomically:YES]){
        [bytes(prompt) writeToFile:join(folder,@"team.md") atomically:YES];
        return @{@"ticket":job};
    }
    *error=@"Could not write the assignment. Check the sync folder and its permissions.";return nil;
}
static NSDictionary *readReply(NSInteger n,NSString *ticket,NSString **error){
    NSString *folder=folderFor(n);
    if(!folder.length || ticket.length!=28 || strspn(ticket.UTF8String,"0123456789abcdef")!=28){
        *error=@"Check the task ID and reconnect the folder.";return nil;
    }
    NSString *path=join(folder,[ticket stringByAppendingString:@".reply.md"]);
    NSString *donePath=join(folder,[ticket stringByAppendingString:@".reply.done"]);
    int fd=open(path.fileSystemRepresentation,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0){if(errno==ENOENT)return [NSDictionary dictionary];*error=@"Could not open the reply. Check folder permissions.";return nil;}
    struct stat statbuf;
    if(fstat(fd,&statbuf)!=0 || !S_ISREG(statbuf.st_mode) || statbuf.st_size>256000){close(fd);*error=@"The reply must be a plain text file under 256 KB.";return nil;}
    NSString *stamp=[NSString stringWithFormat:@"%lld:%ld:%ld",(long long)statbuf.st_size,(long)statbuf.st_mtimespec.tv_sec,statbuf.st_mtimespec.tv_nsec];
    BOOL marked=[files() fileExistsAtPath:donePath];
    @synchronized(stamps){
        if(!marked && ![stamp isEqualToString:stamps[path]]){stamps[path]=stamp;close(fd);return [NSDictionary dictionary];}
        stamps[path]=stamp;
    }
    size_t size=(size_t)statbuf.st_size;char *buf=malloc(size+1);if(!buf){close(fd);*error=@"Could not read the reply.";return nil;}
    ssize_t length=read(fd,buf,size);close(fd);
    NSString *result=length==(ssize_t)size?readText([NSData dataWithBytes:buf length:size]):nil;
    free(buf);
    if(!result||result.length>64000){*error=@"Use UTF-8 text up to 64,000 characters.";return nil;}
    return result.length?@{@"answer":result,@"complete":@(marked || hasText(result,"<!-- daybreak-complete -->"))}:[NSDictionary dictionary];
}
static void resultFor(NSInteger seat,NSDictionary *value,NSString *error,Reply reply){
    dispatch_async(dispatch_get_main_queue(), ^{
        active[seat]=NO; jobs--;
        reply(value,error);
    });
}
static BOOL allowedURL(NSString *s){
    return [@[@"https://grok.com/product/bot",@"https://muse.ai/",@"https://chatgpt.com/codex",@"https://claude.ai/new"] containsObject:s] ||
    ([s hasPrefix:@"grokbot://app/v1/prompt?text="] && s.length<13000);
}
@protocol WKScriptMessageHandlerWithReply <NSObject>
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(Reply)reply;
@end
@interface DaybreakDelegate:NSObject <WKScriptMessageHandlerWithReply>
@end
@implementation DaybreakDelegate
- (void)URLSession:(id)session task:(id)task willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(id)request completionHandler:(void (^)(id))handler{handler(nil);}
- (void)sendModel:(NSInteger)n prompt:(NSString *)prompt reply:(Reply)reply{
    NSString *url=n==1?@"https://api.grok.com/v1/responses":@"https://api.meta.ai/v1/chat/completions";
    NSDictionary *payload=n==1?
        @{@"model":env(@"DAYBREAK_GROK_MODEL")?:@"grok-4.7",@"input":prompt,@"tools":@[@{@"type":@"web_search"}],@"max_output_tokens":@2400}:
        @{@"model":env(@"DAYBREAK_MUSE_MODEL")?:@"muse-spark-1.3",@"messages":@[@{@"role":@"user",@"content":prompt}],@"max_tokens":@3000};
    NSMutableURLRequest *req=[NSMutableURLRequest requestWithURL:[NSURL URLWithString:url]];
    req.HTTPMethod=@"POST";req.HTTPBody=encode(payload);req.timeoutInterval=180;
    [req setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    [req setValue:[@"Bearer " stringByAppendingString:apiKey(n)] forHTTPHeaderField:@"Authorization"];
    NSURLSession *session=[NSURLSession sessionWithConfiguration:[NSURLSessionConfiguration ephemeralSessionConfiguration] delegate:self delegateQueue:nil];
    [[session dataTaskWithRequest:req completionHandler:^(NSData *data,NSURLResponse *response,NSError *err){
        @autoreleasepool {
            NSString *answer=nil,*error=nil;NSDictionary *used=nil;
            @try {
                NSInteger code=[(NSHTTPURLResponse *)response statusCode];
                if(err || code!=200){
                    NSString *body=clipText(readText(data)?:@"",800);
                    error=[NSString stringWithFormat:@"HTTP %ld. %@",(long)code,body.length?body:@"The provider did not accept this request. Check the network, API access and quota."];
                }
                else {
                    NSDictionary *json=decode(data);used=measures(json[@"usage"]);
                    if(n==1){
                        if([json[@"status"] isEqual:@"incomplete"])error=@"The model reply was cut short. Use a narrower brief.";
                        NSMutableArray *all=[NSMutableArray array];NSArray *output=json[@"output"];
                        for(NSUInteger i=0;i<output.count;i++){
                            NSArray *parts=output[i][@"content"];
                            for(NSUInteger j=0;j<parts.count;j++){
                                if([parts[j][@"type"] isEqual:@"output_text"])[all addObject:str(parts[j][@"text"])];
                            }
                        }
                        answer=[all componentsJoinedByString:@"\n"];
                    }else answer=str(json[@"choices"][0][@"message"][@"content"]);
                    if(!answer.length||answer.length>64000)error=@"The provider returned an empty or oversized reply.";
                }
            } @catch(id e){error=@"Unexpected model reply. Check your connection settings.";}
            resultFor(n,error?nil:@{@"answer":answer,@"usage":@[used?:[NSDictionary dictionary]]},error,reply);
        }
    }] resume];
    [session finishTasksAndInvalidate];
}

- (void)handle:(NSDictionary *)q reply:(Reply)reply {
    NSString *action=str(q[@"action"]);NSDictionary *p=q[@"params"];
    if(![p isKindOfClass:[NSDictionary class]]){reply(nil,@"Invalid request.");return;}
    if([action isEqual:@"load"]){
        if(![files() fileExistsAtPath:store]){reply([NSDictionary dictionary],nil);return;}
        NSData *data=[NSData dataWithContentsOfFile:store];
        id state=decode(data);
        if(!isWorkspace(state)){
            reply(nil,@"The project file could not be read. Your files are untouched. Open Recovery to find a previous copy.");return;
        }
        if(!state[@"schema"] && !checkpoint(data,YES))
            warning(@"Recovery unavailable",@"Could not make the pre-upgrade copy. Check disk space and file permissions.");
        reply(state,nil);return;
    }
    if([action isEqual:@"store"] || [action isEqual:@"checkpoint"]){
        BOOL manual=[action isEqual:@"checkpoint"];
        if(!isWorkspace(p)){reply(nil,@"Invalid workspace data.");return;}
        NSData *data=encode(p);
        if(!manual && !writePrivate(data,store)){
            reply(nil,@"Could not save to Application Support. Export your work before closing.");return;
        }
        if(!checkpoint(data,manual)){
            reply(nil,manual?@"Could not save the recovery point.":@"Workspace saved. Its recovery copy failed. Check storage and permissions.");return;
        }
        reply([NSDictionary dictionary],nil);return;
    }
    if([action isEqual:@"snapshots"]){
        NSArray *items=listSnapshots(recoveryDirectory());
        if(!items){reply(nil,@"Could not list recovery files on this Mac.");return;}
        reply(@{@"items":items},nil);return;
    }
    if([action isEqual:@"readSnapshot"]){
        NSDictionary *state=snapshotNamed(str(p[@"name"]));
        if(!state){reply(nil,@"That recovery point is unreadable or unavailable.");return;}
        reply(state,nil);return;
    }
    if([action isEqual:@"showRecovery"]){
        NSString *dir=recoveryDirectory();
        if(dir && [[NSWorkspace sharedWorkspace] openURL:[NSURL fileURLWithPath:dir]])
            reply([NSDictionary dictionary],nil);
        else reply(nil,@"Could not open Recovery in Finder.");
        return;
    }
    if([action isEqual:@"capacity"]){
        dispatch_async(dispatch_get_global_queue(0,0),^{
            @autoreleasepool {
                NSDictionary *all=nil;
                @try {all=capacity();} @catch(id e){all=[NSDictionary dictionary];}
                dispatch_async(dispatch_get_main_queue(),^{reply(all,nil);});
            }
        });return;
    }
    if([action isEqual:@"status"]){reportConnections(reply);return;}
    if([action isEqual:@"external"]){
        NSString *link=str(p[@"url"]);
        if(allowedURL(link) && [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:link]])reply([NSDictionary dictionary],nil);
        else reply(nil,@"Could not open the app. Copy the assignment and open it manually.");
        return;
    }
    if([action isEqual:@"copy"]){
        NSPasteboard *board=[NSPasteboard generalPasteboard];[board clearContents];
        if([board setString:str(p[@"value"]) forType:@"public.utf8-plain-text"])reply([NSDictionary dictionary],nil);else reply(nil,@"Copy failed.");
        return;
    }
    if([action isEqual:@"download"]){
        NSString *name=[str(p[@"file"]) lastPathComponent];
        if(!([name hasSuffix:@".html"]||[name hasSuffix:@".md"])){reply(nil,@"Choose a supported export format.");return;}
        NSSavePanel *panel=[NSSavePanel savePanel];panel.nameFieldStringValue=name;panel.canCreateDirectories=YES;
        if([panel runModal]!=1){reply(@{@"cancelled":@1},nil);return;}
        if([bytes(str(p[@"value"])) writeToFile:panel.URL.path atomically:YES])reply([NSDictionary dictionary],nil);
        else reply(nil,@"Could not save the file. Choose another location.");
        return;
    }
    if([action isEqual:@"import"]){
        NSOpenPanel *panel=[NSOpenPanel openPanel];panel.message=@"Choose a Daybreak Markdown project export.";
        panel.canChooseFiles=YES;panel.canChooseDirectories=NO;panel.allowsMultipleSelection=NO;panel.allowedFileTypes=@[@"md"];
        if([panel runModal]!=1){reply([NSDictionary dictionary],nil);return;}
        NSString *path=panel.URL.path;struct stat st;
        if(lstat(path.fileSystemRepresentation,&st)||!S_ISREG(st.st_mode)||st.st_size>12582912){reply(nil,@"Choose a Markdown file smaller than 12 MB.");return;}
        NSString *body=readText([NSData dataWithContentsOfFile:path]);
        if(body)reply(@{@"body":body},nil);else reply(nil,@"Could not read this file as UTF-8.");
        return;
    }
    if([action isEqual:@"drive"]){
        if(jobs){reply(nil,@"Wait for active work to finish.");return;}
        NSString *err=nil;
        if(!pairDrive(&err)){reply(nil,err);return;}
        reportConnections(reply);return;
    }
    if([action isEqual:@"workspace"]){
        NSString *op=str(p[@"op"]),*err=nil;
        if([op isEqual:@"show"]){
            NSString *path=workspacePath();
            if(path && [[NSWorkspace sharedWorkspace] openURL:[NSURL fileURLWithPath:path]])reply([NSDictionary dictionary],nil);
            else reply(nil,@"The shared workspace is unavailable. Choose it again.");
            return;
        }
        if(jobs){reply(nil,@"Wait for active work to finish.");return;}
        if([op isEqual:@"clear"]){[prefs removeObjectForKey:@"workspace"];[prefs removeObjectForKey:@"workspace-id"];}
        else if(![op isEqual:@"choose"]){reply(nil,@"Invalid workspace request.");return;}
        else if(!chooseWorkspace(&err)){reply(nil,err);return;}
        reportConnections(reply);return;
    }
    if(![p[@"seat"] isKindOfClass:[NSNumber class]]){reply(nil,@"Select a desk.");return;}
    NSInteger n=[p[@"seat"] integerValue];
    if(n<0||n>=4){reply(nil,@"Invalid desk.");return;}
    if([action isEqual:@"login"] && (n==0||n==3)){
        if(active[n]){reply(nil,@"Wait for this desk to finish.");return;}
        if(!findCLI(n)){reply(nil,@"Install this CLI on your Mac first, then check connections.");return;}
        NSString *path=join([NSBundle mainBundle].resourcePath,n==0?@"Claude Login.command":@"Codex Login.command");
        if([[NSWorkspace sharedWorkspace] openURL:[NSURL fileURLWithPath:path]])reply([NSDictionary dictionary],nil);
        else reply(nil,@"Sign in with the CLI, then check connections.");
        return;
    }
    if([action isEqual:@"configure"]){
        if(jobs){reply(nil,@"Wait for active work to finish.");return;}
        NSString *option=str(p[@"action"]);
        if([option isEqual:@"folder"]&&(n==1||n==2)){
            NSOpenPanel *panel=[NSOpenPanel openPanel];panel.message=@"Select a dedicated, shared task folder for this agent.";
            panel.canChooseDirectories=YES;panel.canChooseFiles=NO;panel.canCreateDirectories=YES;panel.allowsMultipleSelection=NO;panel.prompt=@"Use folder";
            if([panel runModal]!=1){reply(nil,@"Folder selection canceled.");return;}
            NSString *path=panel.URL.path.stringByResolvingSymlinksInPath;
            if(!path.length||[path isEqual:NSHomeDirectory()]||[path isEqual:@"/"]||[path isEqual:folderFor(3-n)]
                || (folderFor(3-n).length && ([path hasPrefix:[folderFor(3-n) stringByAppendingString:@"/"]] ||
                    [folderFor(3-n) hasPrefix:[path stringByAppendingString:@"/"]]))){
                reply(nil,@"Choose a separate folder for this agent.");return;
            }
            [prefs setObject:path forKey:key(@"folder",n)];
            [prefs setObject:[NSUUID UUID].UUIDString forKey:key(@"binding",n)];
            [prefs setBool:NO forKey:key(@"manual",n)];
        } else if([option isEqual:@"disable"]||[option isEqual:@"enable"]){
            [prefs removeObjectForKey:key(@"folder",n)];
            [prefs setBool:[option isEqual:@"disable"] forKey:key(@"manual",n)];
        } else {reply(nil,@"Invalid connection.");return;}
        reportConnections(reply);return;
    }
    if([action isEqual:@"findTest"] && (n==1||n==2) && [mode(n) isEqual:@"folder"]){
        dispatch_async(dispatch_get_global_queue(0,0),^{
            @autoreleasepool {
                NSString *t=setupTicket(n);
                dispatch_async(dispatch_get_main_queue(),^{reply(@{@"ticket":t},nil);});
            }
        });return;
    }
    if([action isEqual:@"collect"]){
        if((n!=1&&n!=2)||![mode(n) isEqual:@"folder"]||![str(p[@"binding"]) isEqual:([prefs stringForKey:key(@"binding",n)]?:folderFor(n).lastPathComponent)]){reply(nil,@"Choose a sync folder first.");return;}
        dispatch_async(dispatch_get_global_queue(0,0),^{
            @autoreleasepool{
                NSString *err=nil;NSDictionary *result=nil;
                @try {result=readReply(n,str(p[@"ticket"]),&err);} @catch(id e){err=@"Check the folder connection.";}
                dispatch_async(dispatch_get_main_queue(),^{reply(result,err);});
            }
        });return;
    }
    if(![action isEqual:@"run"]){reply(nil,@"Unknown request.");return;}
    NSString *prompt=str(p[@"prompt"]),*kind=mode(n);
    if(([kind isEqual:@"folder"]&&![str(p[@"binding"]) isEqual:([prefs stringForKey:key(@"binding",n)]?:folderFor(n).lastPathComponent)])||!prompt.length||prompt.length>350000||![kind isEqual:p[@"mode"]]||[kind isEqual:@"manual"]){
        reply(nil,@"Check the assignment and selected connection.");return;
    }
    if(active[n]){reply(nil,@"That desk is already running.");return;}
    NSString *access=str(p[@"access"]);
    if(access.length){
        NSString *current=workspaceInfo()[@"id"];
        if(![kind isEqual:@"cli"] || (![access isEqual:@"read"]&&![access isEqual:@"edit"]) ||
           !current.length || ![current isEqual:p[@"workspace"]]){
            reply(nil,@"The shared workspace changed. Review it in Connections and start again.");return;
        }
        // One local agent changes files at a time.
        static BOOL editing=NO;
        if([access isEqual:@"edit"]){
            if(editing){reply(nil,@"Another agent is working in the shared workspace. Try again when it finishes.");return;}
            editing=YES;Reply done=reply;
            reply=^(id value,NSString *problem){editing=NO;done(value,problem);};
        }
    }
    active[n]=YES;jobs++;
    if([kind isEqual:@"api"]){[self sendModel:n prompt:prompt reply:reply];return;}
    dispatch_async(dispatch_get_global_queue(0,0),^{
        @autoreleasepool {
            NSString *error=nil;NSDictionary *result=nil;
            @try{
                if([kind isEqual:@"folder"])result=dispatchFile(n,prompt,&error);
                else {
                    NSString *output=callCLI(n,NO,prompt,access,&error);
                    if(!error)result=cliReply(n,output,&error);
                }
            }@catch(id e){error=@"The task could not be completed. Check the selected tool in Connections.";}
            resultFor(n,result,error,reply);
        }
    });
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(Reply)reply{
    if(!message.frameInfo.isMainFrame||![message.body isKindOfClass:[NSDictionary class]]){reply(nil,@"Invalid source.");return;}
    @try{[self handle:message.body reply:reply];}
    @catch(id e){reply(nil,@"Daybreak could not complete that operation.");}
}
- (void)webView:(WKWebView *)v decidePolicyForNavigationAction:(WKNavigationAction *)a decisionHandler:(void (^)(NSInteger))decide{
    NSURL *url=[a.request URL];decide((!url||[url.absoluteString isEqual:@"about:blank"])?1:0);
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web{
    [web loadHTMLString:document baseURL:nil];
}
- (BOOL)windowShouldClose:(id)sender{return confirmQuit();}
- (NSUInteger)applicationShouldTerminate:(id)sender{return confirmQuit()?1:0;}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(id)sender{return YES;}
// Quitting ends local turns instead of leaving them writing unattended.
- (void)applicationWillTerminate:(NSNotification *)note{
    for(int i=0;i<4;i++){NSTask *cli=nil;@synchronized(stamps){cli=working[i];}if(cli)stopTask(cli);}
}
- (BOOL)applicationShouldHandleReopen:(NSApplication *)app hasVisibleWindows:(BOOL)visible {
    [mainWindow makeKeyAndOrderFront:nil];return YES;
}
- (void)recovery:(id)sender{[office evaluateJavaScript:@"window.daybreakMenu('recovery')" completionHandler:nil];}
- (void)chat:(id)sender{[office evaluateJavaScript:@"window.daybreakMenu('chat')" completionHandler:nil];}
- (void)projects:(id)sender{[office evaluateJavaScript:@"window.daybreakMenu('projects')" completionHandler:nil];}
- (void)connections:(id)sender{[office evaluateJavaScript:@"window.daybreakMenu('connect')" completionHandler:nil];}
- (void)newProject:(id)sender{[office evaluateJavaScript:@"window.daybreakMenu('new')" completionHandler:nil];}
- (void)guide:(id)sender{[office evaluateJavaScript:@"window.daybreakMenu('help')" completionHandler:nil];}
- (NSMenu *)submenu:(NSString *)title in:(NSMenu *)bar{
    NSMenuItem *item=[bar addItemWithTitle:title action:NULL keyEquivalent:@""];
    NSMenu *menu=[[NSMenu alloc]initWithTitle:title];item.submenu=menu;return menu;
}
- (void)installMenus:(NSApplication *)app{
    NSMenu *bar=[[NSMenu alloc] initWithTitle:@""];
    NSMenu *menu=[self submenu:@"Daybreak" in:bar];
    [menu addItemWithTitle:@"About Daybreak" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [menu addItemWithTitle:@"Connections…" action:@selector(connections:) keyEquivalent:@","].target=self;
    [menu addItem:[NSMenuItem separatorItem]];
    [menu addItemWithTitle:@"Hide Daybreak" action:@selector(hide:) keyEquivalent:@"h"];
    [menu addItemWithTitle:@"Quit Daybreak" action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *file=[self submenu:@"File" in:bar];
    [file addItemWithTitle:@"New Project" action:@selector(newProject:) keyEquivalent:@"n"].target=self;
    [file addItemWithTitle:@"Team Chat" action:@selector(chat:) keyEquivalent:@"t"].target=self;
    [file addItemWithTitle:@"Projects…" action:@selector(projects:) keyEquivalent:@"o"].target=self;
    [file addItemWithTitle:@"Recovery…" action:@selector(recovery:) keyEquivalent:@""].target=self;
    [file addItemWithTitle:@"Close Window" action:@selector(performClose:) keyEquivalent:@"w"];
    NSMenu *edit=[self submenu:@"Edit" in:bar];
    [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"Redo" action:@selector(redo:) keyEquivalent:@"Z"];
    [edit addItem:[NSMenuItem separatorItem]];
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSMenu *window=[self submenu:@"Window" in:bar];
    [window addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [window addItemWithTitle:@"Zoom" action:@selector(performZoom:) keyEquivalent:@""];
    [window addItemWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask=(1UL<<18)|(1UL<<20);
    NSMenu *help=[self submenu:@"Help" in:bar];
    [help addItemWithTitle:@"Daybreak Guide" action:@selector(guide:) keyEquivalent:@"?"].target=self;
    app.mainMenu=bar;
}
- (void)applicationDidFinishLaunching:(NSNotification *)note{
    NSApplication *app=[NSApplication sharedApplication];[self installMenus:app];
    prefs=[NSUserDefaults standardUserDefaults];stamps=[NSMutableDictionary dictionary];
    NSString *dir=join(NSHomeDirectory(),@"Library/Application Support/Daybreak");
    [files() createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:NULL];
    struct stat info;
    if(lstat(dir.fileSystemRepresentation,&info) || !S_ISDIR(info.st_mode) ||
       info.st_uid!=getuid() || chmod(dir.fileSystemRepresentation,0700)){
        warning(@"Cannot open the workspace",@"Check access to the Daybreak folder in Application Support.");[app terminate:nil];return;
    }
    store=join(dir,@"Projects.json");
    document=readText([NSData dataWithContentsOfFile:join([NSBundle mainBundle].resourcePath,@"Office.html")]);
    if(!document.length){warning(@"Could not open Daybreak",@"Move the entire Daybreak app to Applications and try again.");[app terminate:nil];return;}
    NSRect bounds=[NSScreen mainScreen].visibleFrame;
    NSRect frame={{0,0},{fmin(1370,bounds.size.width*.95),fmin(890,bounds.size.height*.89)}};
    mainWindow=[[NSWindow alloc]initWithContentRect:frame styleMask:15 backing:2 defer:NO];
    mainWindow.releasedWhenClosed=NO;mainWindow.title=@"Daybreak";mainWindow.delegate=self;
    mainWindow.contentMinSize=(NSSize){840,560};[mainWindow center];[mainWindow setFrameAutosaveName:@"DaybreakMain"];
    WKWebViewConfiguration *cfg=[WKWebViewConfiguration new];
    WKUserContentController *controller=[WKUserContentController new];
    [controller addScriptMessageHandlerWithReply:self contentWorld:[WKContentWorld pageWorld] name:@"daybreak"];
    cfg.userContentController=controller;
    office=[[WKWebView alloc]initWithFrame:frame configuration:cfg];
    office.navigationDelegate=self;office.autoresizingMask=18;
    mainWindow.contentView=office;
    [office loadHTMLString:document baseURL:nil];
    [mainWindow makeKeyAndOrderFront:nil];[mainWindow makeFirstResponder:office];[app activateIgnoringOtherApps:YES];
}
@end
static DaybreakDelegate *delegate;
int main(int argc,char **argv){
    @autoreleasepool {
        NSApplication *app=[NSApplication sharedApplication];
        [app setActivationPolicy:0];delegate=[DaybreakDelegate new];app.delegate=delegate;
        [app run];
    }
    return 0;
}
