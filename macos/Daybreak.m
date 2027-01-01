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
static NSFileManager *files(void){return [NSFileManager defaultManager];}
static NSString *key(NSString *purpose, NSInteger n){return [NSString stringWithFormat:@"%@-%ld",purpose,(long)n];}
static NSData *encode(id x){return [NSJSONSerialization dataWithJSONObject:x options:0 error:NULL];}
static id decode(NSData *data){return data?[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL]:nil;}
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
static NSString *cliName(NSInteger n){return @[@"claude",@"grok",@"muse",@"codex"][n];}
static NSString *toolName(NSInteger n){return @[@"Claude Code",@"Grok Build",@"Muse Code",@"Codex"][n];}
static NSArray *binPaths(void){
    NSMutableArray *paths=[NSMutableArray array];
    NSArray *base=@[@"~/.local/bin",@"~/.volta/bin",@"~/.npm-global/bin",@"~/.bun/bin",@"~/.asdf/shims",@"~/.grok/bin",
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
    // The Codex app carries the same tool and shares its sign-in.
    if(n==3)paths=[[[paths componentsJoinedByString:@":"] stringByAppendingString:
        @":/Applications/Codex.app/Contents/Resources:/Applications/ChatGPT.app/Contents/Resources"] componentsSeparatedByString:@":"];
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
    // Muse Code has its own paid plan, so it runs only if the owner chose it.
    if((n==1||[prefs boolForKey:key(@"direct",n)])&&findCLI(n))return @"cli";
    if([env(@"DAYBREAK_MODEL_APIS") isEqualToString:@"1"] && apiKey(n).length)return @"api";
    return @"manual";
}
// The local tools use their own sign-ins. Keys never reach them.
static NSDictionary *cliEnvironment(void){
    NSMutableDictionary *e=[[NSProcessInfo processInfo].environment mutableCopy];
    NSArray *keys=@[@"OPENAI_API_KEY",@"ANTHROPIC_API_KEY",@"XAI_API_KEY",@"MODEL_API_KEY",@"CLAUDECODE",@"ANTHROPIC_API_KEY_FD",@"ANTHROPIC_AUTH_TOKEN",@"OPENAI_BASE_URL",@"ANTHROPIC_BASE_URL",@"CLAUDE_CODE_USE_BEDROCK",@"CLAUDE_CODE_USE_VERTEX",@"CLAUDE_CODE_USE_FOUNDRY",@"CODEX_API_KEY",
        @"META_API_KEY",@"GROK_DEPLOYMENT_KEY",@"GROK_CLI_CHAT_PROXY_BASE_URL"];
    for(NSUInteger i=0;i<keys.count;i++) [e removeObjectForKey:keys[i]];
    e[@"PATH"]=[binPaths() componentsJoinedByString:@":"];
    e[@"CLAUDE_CODE_SKIP_PROMPT_HISTORY"]=@"1";e[@"NO_COLOR"]=@"1";e[@"GROK_DISABLE_AUTOUPDATER"]=@"1";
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
static NSString *const NO_REPLY=@"No complete reply came back. Try again.";
// Say what the tool itself reported, so a failure is never a mystery.
static NSString *failure(NSInteger n,NSString *why){
    why=[why stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
    if(!why.length)return NO_REPLY;
    if(limitText(why))return limitError(n);
    const char *c=why.lowercaseString.UTF8String;
    if(c&&(strstr(c,"not signed in")||strstr(c,"not logged in")||strstr(c,"/login")||strstr(c,"log in again")||strstr(c,"sign in again")||
        strstr(c,"login expired")||strstr(c,"authentication_error")||strstr(c,"401 unauthorized")))
        return [NSString stringWithFormat:@"Sign-in needed. %@ is signed out on this Mac. Connect it again.",toolName(n)];
    if(why.length>300)why=[[why substringToIndex:300] stringByAppendingString:@"…"];
    return [NSString stringWithFormat:@"%@ reported: %@",toolName(n),why];
}
// A plain chat turn. The tool answers in text and cannot open files here.
// Grok can search the web, which is its job on the team.
static NSArray *chatArguments(NSInteger n,NSString *source){
    if(n==0)return @[@"-p",@"--output-format",@"stream-json",@"--verbose",@"--tools",@"",@"--strict-mcp-config",@"--no-session-persistence"];
    if(n==1)return @[@"--no-auto-update",@"--prompt-file",source,@"--output-format",@"json",@"--tools",@"web_search",
        @"--deny",@"MCPTool(*)",@"--permission-mode",@"dontAsk",@"--no-subagents",@"--no-memory",@"--no-plan"];
    if(n==2)return @[@"exec",@"--json",@"--prompt-file",source,@"--disable-write",@"--disable-shell",@"--disable-reminders",
        @"--disable-request-user-input",@"--no-foreign-personal-context",@"--no-session-log"];
    return @[@"exec",@"--json",@"--ephemeral",@"--skip-git-repo-check",@"--sandbox",@"read-only",@"--ignore-user-config",@"-"];
}
// Grok Build has no status command. Its sign-in is this file.
static BOOL grokSignedIn(void){
    NSString *home=env(@"GROK_HOME");
    if(!home.length)home=join(NSHomeDirectory(),@".grok");
    NSDictionary *saved=dictOf(decode([NSData dataWithContentsOfFile:join(home,@"auth.json")]));
    return [saved count]>0;
}
// access is empty for an isolated text turn, or read / edit in the workspace.
static NSString *callCLI(NSInteger n,BOOL probe,NSString *prompt,NSString *access,NSString **err){
    NSString *shared=nil;BOOL edit=[access isEqualToString:@"edit"];
    if(access.length && !(shared=workspacePath())){*err=@"The shared workspace is unavailable. Choose it again in Connections.";return nil;}
    if(shared&&(n==1||n==2)){*err=@"This desk replies in text and cannot open the shared workspace.";return nil;}
    NSString *cmd=findCLI(n);
    if(!cmd){*err=[NSString stringWithFormat:@"%@ is not installed on this Mac. Connect it in Connections.",toolName(n)];return nil;}
    if(probe&&n==1){if(grokSignedIn())return @"OK";*err=failure(n,@"not signed in");return nil;}
    NSString *tmp=join(NSTemporaryDirectory(),[NSUUID UUID].UUIDString);
    if(![files() createDirectoryAtPath:tmp withIntermediateDirectories:NO attributes:nil error:NULL]){
        *err=@"Could not open a temporary workspace.";return nil;
    }
    NSString *source=join(tmp,@"input"), *dest=join(tmp,@"reply"), *problems=join(tmp,@"problems"), *wd=join(tmp,@"work");
    NSString *answer=nil;
    @try {
        BOOL ok=[files() createDirectoryAtPath:wd withIntermediateDirectories:NO attributes:nil error:NULL]
          &&[files() createFileAtPath:source contents:bytes(prompt) attributes:nil]
          &&[files() createFileAtPath:dest contents:bytes(@"") attributes:nil]
          &&[files() createFileAtPath:problems contents:bytes(@"") attributes:nil];
        if(!ok){*err=@"Could not create the request files."; return nil;}
        NSFileHandle *input=[NSFileHandle fileHandleForReadingAtPath:source];
        NSFileHandle *output=[NSFileHandle fileHandleForWritingAtPath:dest];
        NSFileHandle *trouble=[NSFileHandle fileHandleForWritingAtPath:problems];
        if(!input||!output||!trouble){*err=@"Could not access the request files.";return nil;}
        NSTask *cli=[NSTask new];cli.executableURL=[NSURL fileURLWithPath:cmd];
        cli.currentDirectoryURL=[NSURL fileURLWithPath:shared?:wd];
        if(probe)cli.arguments=n==0?@[@"auth",@"status"]:n==2?@[@"usage"]:@[@"login",@"status"];
        else if(shared)cli.arguments=workspaceArguments(n,edit);
        else cli.arguments=chatArguments(n,source);
        cli.environment=cliEnvironment();cli.standardInput=input;cli.standardOutput=output;cli.standardError=trouble;
        BOOL launched=[cli launchAndReturnError:NULL];[input closeFile];[output closeFile];[trouble closeFile];
        if(!launched){*err=@"Could not launch the tool. Check the installation and sign in.";return nil;}
        if(!probe)@synchronized(stamps){working[n]=cli;}
        int remaining=probe?120:shared?18000:3000;
        NSUInteger seenOut=0, seenErr=0;
        while(cli.isRunning && remaining-->0){
            if(!probe){
                NSString *outNow=readText([NSData dataWithContentsOfFile:dest])?:@"";
                NSString *errNow=readText([NSData dataWithContentsOfFile:problems])?:@"";
                if(textBytes(outNow)>seenOut){emitStream(n,clipText(textFromByte(outNow,seenOut),4000),NO);seenOut=textBytes(outNow);}
                if(textBytes(errNow)>seenErr){emitStream(n,clipText(textFromByte(errNow,seenErr),2000),YES);seenErr=textBytes(errNow);}
            }
            usleep(100000);
        }
        if(cli.isRunning){
            stopTask(cli);*err=@"The tool took too long to reply. Try again.";return nil;
        }
        [cli waitUntilExit];
        if(cli.terminationStatus!=0&&!probe){
            // A failed turn can still carry its reason and the plan windows.
            NSString *why=nil;cliReply(n,readText([NSData dataWithContentsOfFile:dest])?:@"",&why);
            if(!why.length||[why isEqual:NO_REPLY]){
                NSArray *lines=[[readText([NSData dataWithContentsOfFile:problems]) stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]] componentsSeparatedByString:@"\n"];
                NSString *last=lines.count?lines[lines.count-1]:@"";
                why=failure(n,last.length?last:[NSString stringWithFormat:@"it stopped with code %d.",cli.terminationStatus]);
            }
            *err=why;return nil;
        }
        if(cli.terminationStatus!=0){*err=failure(n,@"not signed in");return nil;}
        answer=probe?@"OK":readText([NSData dataWithContentsOfFile:dest]);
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
    NSString *answer=nil,*why=@"";NSMutableArray *usage=[NSMutableArray array];
    if(n==0){
        NSArray *lines=[text componentsSeparatedByString:@"\n"];
        for(NSUInteger j=0;j<lines.count;j++){
            NSDictionary *event=dictOf(decode(bytes(lines[j])));
            if([event[@"type"] isEqual:@"rate_limit_event"])readClaudeLimits(dictOf(event[@"rate_limit_info"]));
            if(![event[@"type"] isEqual:@"result"])continue;
            if([event[@"is_error"] boolValue]){why=str(event[@"result"]);continue;}
            answer=str(event[@"result"]);
            [usage addObject:measures(event[@"usage"])];
        }
    }else if(n==1){
        NSDictionary *result=dictOf(decode(bytes(text)));
        NSArray *lines=[text componentsSeparatedByString:@"\n"];
        for(NSUInteger j=lines.count;!result&&j>0;j--)result=dictOf(decode(bytes(lines[j-1])));
        if([result[@"type"] isEqual:@"error"]||[numOf(result[@"is_error"]) boolValue]){
            why=str(result[@"message"]);if(!why.length)why=str(result[@"error"]);if(!why.length)why=str(result[@"text"]);
        }else{
            answer=str(result[@"text"]);if(!answer.length)answer=str(result[@"result"]);
            if(answer.length)[usage addObject:measures(result[@"usage"])];
        }
    }else if(n==2){
        NSArray *lines=[text componentsSeparatedByString:@"\n"];
        for(NSUInteger j=0;j<lines.count;j++){
            NSDictionary *event=dictOf(decode(bytes(lines[j]))),*load=dictOf(event[@"payload"]);NSString *kind=str(event[@"payload_type"]);
            if([kind isEqual:@"run.terminal.completed"])answer=str(load[@"text"]);
            else if([kind hasPrefix:@"run.terminal."])why=str(load[@"reason"]);
            if(![kind isEqual:@"run.usage"]||![load[@"models"] isKindOfClass:[NSArray class]])continue;
            NSArray *models=load[@"models"];
            for(NSUInteger k=0;k<models.count;k++){
                NSDictionary *m=dictOf(models[k]);NSMutableDictionary *used=[measures(m) mutableCopy];
                if(numOf(m[@"cached_tokens"]))used[@"cached_input_tokens"]=m[@"cached_tokens"];
                [usage addObject:used];
            }
        }
    }else if(n==3){
        NSArray *lines=[text componentsSeparatedByString:@"\n"];
        BOOL complete=NO;
        for(NSUInteger j=0;j<lines.count;j++){
            NSDictionary *event=decode(bytes(lines[j]));
            if(![event isKindOfClass:[NSDictionary class]])continue;
            if([event[@"type"] isEqual:@"turn.failed"]){
                *error=failure(n,str(dictOf(event[@"error"])[@"message"]));return nil;}
            if([event[@"type"] isEqual:@"error"])why=str(event[@"message"]);
            if([event[@"type"] isEqual:@"item.completed"] && [event[@"item"][@"type"] isEqual:@"agent_message"])
                answer=str(event[@"item"][@"text"]);
            if([event[@"type"] isEqual:@"turn.completed"]){
                [usage addObject:measures(event[@"usage"])];complete=YES;
            }
        }
        if(!complete)answer=nil;
    }
    if(!answer.length){*error=failure(n,why);return nil;}
    if(answer.length>64000){*error=@"The reply is longer than 64,000 characters. Ask for a shorter one.";return nil;}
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

// Grok Bot starts a routine when its private address is called. The address and
// key stay in one private file on this Mac, never in the workspace or a prompt.
// A desk can wear the owner's own .vrm character. The copy never leaves this Mac.
static NSString *characterFile(NSInteger n){return join(join(store.stringByDeletingLastPathComponent,@"Characters"),[key(@"desk",n) stringByAppendingString:@".vrm"]);}
static NSData *readCharacter(NSString *path,NSString **err){
    struct stat st;
    if(!path.length||lstat(path.fileSystemRepresentation,&st)||!S_ISREG(st.st_mode)){*err=@"Choose a .vrm character file.";return nil;}
    if(st.st_size>64000000){*err=@"Choose a character smaller than 64 MB.";return nil;}
    NSData *data=[NSData dataWithContentsOfFile:path];
    if(data.length>64000000){*err=@"Choose a character smaller than 64 MB.";return nil;}
    if(data.length<28||memcmp(data.bytes,"glTF",4)){*err=@"This is not a VRM character file.";return nil;}
    return data;
}
static NSString *wakeFile(void){return join(store.stringByDeletingLastPathComponent,@"GrokBot.json");}
static BOOL wakeAddress(NSString *s){
    NSURL *url=[NSURL URLWithString:s];NSString *host=url.host.lowercaseString;
    if(s.length>600||![url.scheme isEqual:@"https"]||!host.length)return NO;
    // A routine address is a plain path. The key goes in a header, never here.
    if(url.user||url.password||url.port||url.query||url.fragment||url.path.length<2)return NO;
    NSArray *owners=@[@"grok.com",@"x.ai",@"cursor.sh",@"cursor.com"];
    for(NSUInteger i=0;i<owners.count;i++)
        if([host isEqual:owners[i]]||[host hasSuffix:[@"." stringByAppendingString:owners[i]]])return YES;
    return NO;
}
static NSDictionary *wakeSettings(void){
    NSDictionary *w=store.length?dictOf(decode([NSData dataWithContentsOfFile:wakeFile()])):nil;
    return wakeAddress(str(w[@"url"]))&&str(w[@"key"]).length?w:nil;
}
static NSDictionary *connection(NSInteger n){
    NSString *kind=mode(n),*folder=folderFor(n);
    if([kind isEqualToString:@"folder"]){
        NSString *name=folder.lastPathComponent;
        return @{@"mode":kind,@"wake":[NSNumber numberWithBool:n==1&&wakeSettings()!=nil],@"label":[@"Sync folder · " stringByAppendingString:name],@"folder":name,@"binding":[prefs stringForKey:key(@"binding",n)]?:name,
        @"info":@"Assignments are written to the selected folder. Set up the agent to read and reply there. Folder selection alone does not connect an account."};
    }
    if([kind isEqualToString:@"cli"]){
        NSString *error=nil;
        if(callCLI(n,YES,@"",@"",&error))return @{@"mode":kind,@"label":toolName(n),
           @"info":@"Signed in on this Mac. Replies come from your own account and use its plan limits."};
        return @{@"mode":@"manual",@"label":@"Signed out",@"installed":@YES,@"info":[NSString stringWithFormat:@"%@ is installed but signed out.",toolName(n)]};
    }
    if([kind isEqualToString:@"api"])return @{@"mode":kind,@"label":n==1?@"Grok model API":@"Muse Spark API",
       @"info":@"Using separate developer API access. Provider charges may apply. No consumer app history is shared."};
    if([prefs boolForKey:key(@"manual",n)])return @{@"mode":@"manual",@"label":@"Turned off",@"off":@YES,@"info":@"You turned this connection off."};
    return @{@"mode":@"manual",@"label":@"Not connected",@"info":n==2?@"Link the task folder your Muse can open, or use Muse Code.":
        [NSString stringWithFormat:@"%@ is not installed on this Mac.",toolName(n)]};
}
static void reportConnections(Reply reply){
    dispatch_group_t grp=dispatch_group_create();
    NSMutableDictionary *reports=[NSMutableDictionary dictionary];
    for(NSInteger i=0;i<4;i++){
        dispatch_group_async(grp, dispatch_get_global_queue(0,0), ^{
            @autoreleasepool {
                NSDictionary *record=nil;
                @try {record=connection(i);}
                @catch(id problem){record=@{@"mode":@"manual",@"label":@"Check tool",@"info":@"Connection check failed. Quit and reopen Daybreak, then check again."};}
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
    if(folder.length && [bytes(prompt) writeToFile:join(folder,[job stringByAppendingString:@".task.md"]) atomically:YES])
        return @{@"ticket":job};
    *error=@"Could not write the assignment. Check the sync folder and its permissions.";return nil;
}
static NSDictionary *readReply(NSInteger n,NSString *ticket,NSString **error){
    NSString *folder=folderFor(n);
    if(!folder.length || ticket.length!=28 || strspn(ticket.UTF8String,"0123456789abcdef")!=28){
        *error=@"Check the task ID and reconnect the folder.";return nil;
    }
    NSString *path=join(folder,[ticket stringByAppendingString:@".reply.md"]);
    int fd=open(path.fileSystemRepresentation,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0){if(errno==ENOENT)return [NSDictionary dictionary];*error=@"Could not open the reply. Check folder permissions.";return nil;}
    struct stat statbuf;
    if(fstat(fd,&statbuf)!=0 || !S_ISREG(statbuf.st_mode) || statbuf.st_size>256000){close(fd);*error=@"The reply must be a plain text file under 256 KB.";return nil;}
    NSString *stamp=[NSString stringWithFormat:@"%lld:%ld:%ld",(long long)statbuf.st_size,(long)statbuf.st_mtimespec.tv_sec,statbuf.st_mtimespec.tv_nsec];
    @synchronized(stamps){
        if(![stamp isEqualToString:stamps[path]]){
            stamps[path]=stamp;
            // A finished reply can carry a completion marker. Read it now
            // instead of waiting for a second identical stamp.
            size_t peek=(size_t)statbuf.st_size;char *tmp=malloc(peek+1);
            if(tmp){
                ssize_t got=read(fd,tmp,peek);close(fd);
                NSString *early=got==(ssize_t)peek?readText([NSData dataWithBytes:tmp length:peek]):nil;
                free(tmp);
                if(hasText(early,"<!-- daybreak-complete -->") && early.length<=64000)
                    return @{@"answer":early};
                return [NSDictionary dictionary];
            }
            close(fd);return [NSDictionary dictionary];
        }
    }
    size_t size=(size_t)statbuf.st_size;char *buf=malloc(size+1);if(!buf){close(fd);*error=@"Could not read the reply.";return nil;}
    ssize_t length=read(fd,buf,size);close(fd);
    NSString *result=length==(ssize_t)size?readText([NSData dataWithBytes:buf length:size]):nil;
    free(buf);
    if(!result||result.length>64000){*error=@"Use UTF-8 text up to 64,000 characters.";return nil;}
    return result.length?@{@"answer":result}:[NSDictionary dictionary];
}
static void resultFor(NSInteger seat,NSDictionary *value,NSString *error,Reply reply){
    dispatch_async(dispatch_get_main_queue(), ^{
        active[seat]=NO; jobs--;
        reply(value,error);
    });
}
static BOOL openHelper(NSString *name){
    NSString *path=join([NSBundle mainBundle].resourcePath,[name stringByAppendingString:@".command"]);
    return [files() fileExistsAtPath:path]&&[[NSWorkspace sharedWorkspace] openURL:[NSURL fileURLWithPath:path]];
}
static BOOL allowedURL(NSString *s){
    return [@[@"https://grok.com/product/bot",@"https://muse.ai/",@"https://chatgpt.com/codex",@"https://claude.ai/new"] containsObject:s] ||
    ([s hasPrefix:@"grokbot://app/v1/prompt?text="] && s.length<13000);
}
// The public thread where the desks coordinate. Read only, without a sign-in.
// Change both values when you reuse Daybreak with another repository.
#define THREAD_OWNER @"felix4g"
#define THREAD_REPO @"felix4g/DayBreak"
// Anyone can comment on a public repository, so keep the owner's posts only.
#define THREAD_ISSUE @"1"
#define THREAD_POSTS 30
// The owner's posts on the coordination issue. Other issues are left out.
static NSDictionary *threadPosts(NSData *data,NSInteger code){
    if(code!=200||!data||data.length>4000000)return nil;
    id all=decode(data);if(![all isKindOfClass:[NSArray class]])return nil;
    NSMutableArray *items=[NSMutableArray array];
    for(NSUInteger i=0;i<[(NSArray *)all count];i++){
        NSDictionary *c=dictOf(((NSArray *)all)[i]);NSString *body=str(c[@"body"]),*at=str(c[@"created_at"]);
        if(!body.length||!at.length||![dictOf(c[@"user"])[@"login"] isEqual:THREAD_OWNER])continue;
        if(![str(c[@"issue_url"]) hasSuffix:@"/issues/" THREAD_ISSUE])continue;
        if(body.length>6000)body=[body substringToIndex:6000];
        [items addObject:@{@"body":body,@"at":at}];
    }
    return @{@"items":items,@"more":[NSNumber numberWithBool:[(NSArray *)all count]==100]};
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
                if(err || code!=200)error=@"The provider did not accept this request. Check the network, API access and quota.";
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

// Start the owner's Grok Bot routine. Accepted means it began, not finished.
- (BOOL)wake:(NSString *)ticket prompt:(NSString *)prompt{
    NSDictionary *w=wakeSettings();if(!w)return NO;
    NSMutableURLRequest *req=[NSMutableURLRequest requestWithURL:[NSURL URLWithString:w[@"url"]]];
    req.HTTPMethod=@"POST";req.timeoutInterval=20;
    req.HTTPBody=encode(@{@"ticket":ticket,@"reply_file":[ticket stringByAppendingString:@".reply.md"],@"task":prompt});
    [req setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    [req setValue:[@"Bearer " stringByAppendingString:w[@"key"]] forHTTPHeaderField:@"Authorization"];
    NSURLSession *session=[NSURLSession sessionWithConfiguration:[NSURLSessionConfiguration ephemeralSessionConfiguration] delegate:self delegateQueue:nil];
    __block BOOL started=NO;dispatch_semaphore_t done=dispatch_semaphore_create(0);
    [[session dataTaskWithRequest:req completionHandler:^(NSData *data,NSURLResponse *response,NSError *err){
        NSInteger code=err?0:[(NSHTTPURLResponse *)response statusCode];
        started=code>=200&&code<300;dispatch_semaphore_signal(done);
    }] resume];
    [session finishTasksAndInvalidate];
    dispatch_semaphore_wait(done,dispatch_time(DISPATCH_TIME_NOW,25*NSEC_PER_SEC));
    return started;
}
- (void)readThread:(Reply)reply{[self readThread:reply page:1 found:@[]];}
// Reads back until it has enough posts, three pages at most.
- (void)readThread:(Reply)reply page:(NSInteger)page found:(NSArray *)found{
    NSMutableURLRequest *req=[NSMutableURLRequest requestWithURL:[NSURL URLWithString:[NSString stringWithFormat:@"https://api.github.com/repos/" THREAD_REPO @"/issues/comments?sort=created&direction=desc&per_page=100&page=%ld",(long)page]]];
    req.timeoutInterval=20;
    [req setValue:@"application/vnd.github+json" forHTTPHeaderField:@"Accept"];
    NSURLSession *session=[NSURLSession sessionWithConfiguration:[NSURLSessionConfiguration ephemeralSessionConfiguration] delegate:self delegateQueue:nil];
    [[session dataTaskWithRequest:req completionHandler:^(NSData *data,NSURLResponse *response,NSError *err){
        @autoreleasepool {
            NSDictionary *posts=nil;
            @try {if(!err)posts=threadPosts(data,[(NSHTTPURLResponse *)response statusCode]);} @catch(id e){posts=nil;}
            NSMutableArray *all=[NSMutableArray array];NSArray *fresh=posts[@"items"];
            for(NSUInteger i=0;i<found.count;i++)[all addObject:found[i]];
            for(NSUInteger i=0;i<fresh.count&&all.count<THREAD_POSTS;i++)[all addObject:fresh[i]];
            BOOL more=[posts[@"more"] boolValue]&&all.count<THREAD_POSTS&&page<3;
            dispatch_async(dispatch_get_main_queue(),^{
                if(!posts&&page==1)reply(nil,@"Could not read the GitHub thread. Daybreak tries again soon.");
                else if(more)[self readThread:reply page:page+1 found:all];
                else reply(@{@"items":all},nil);
            });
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
    if([action isEqual:@"thread"]){[self readThread:reply];return;}
    if([action isEqual:@"status"]){reportConnections(reply);return;}
    if([action isEqual:@"connectAll"]){
        if(jobs){reply(nil,@"Wait for active work to finish.");return;}
        for(NSInteger i=0;i<4;i++)[prefs setBool:NO forKey:key(@"manual",i)];
        if(openHelper(@"Connect Everyone"))reply([NSDictionary dictionary],nil);
        else reply(nil,@"Could not open the setup window.");
        return;
    }
    if([action isEqual:@"wake"]){
        NSString *url=[str(p[@"url"]) stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
        NSString *secret=[str(p[@"key"]) stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
        if([secret hasPrefix:@"Bearer "])secret=[secret componentsSeparatedByString:@" "][1];
        if(!url.length&&!secret.length)[files() removeItemAtPath:wakeFile() error:NULL];
        else if(!wakeAddress(url)){reply(nil,@"Paste the POST to address from your Grok Bot routine.");return;}
        else if(!secret.length||secret.length>2000||[[secret componentsSeparatedByString:@"\n"] count]>1){reply(nil,@"Paste the key from the same routine.");return;}
        else if(!writePrivate(encode(@{@"url":url,@"key":secret}),wakeFile())){reply(nil,@"Could not save the routine on this Mac.");return;}
        reportConnections(reply);return;
    }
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
    if([action isEqual:@"character"]){
        // "keep" follows only after the office has drawn the chosen file.
        static NSData *picked=nil;static NSInteger pickedFor=-1;
        NSString *op=str(p[@"op"]),*path=characterFile(n),*err=nil;NSData *data=nil;
        if([op isEqual:@"load"]){
            if([files() fileExistsAtPath:path])data=readCharacter(path,&err);
        }else if([op isEqual:@"choose"]){
            NSOpenPanel *panel=[NSOpenPanel openPanel];panel.message=@"Choose a .vrm character for this desk. It stays on this Mac.";
            panel.canChooseFiles=YES;panel.canChooseDirectories=NO;panel.allowsMultipleSelection=NO;panel.allowedFileTypes=@[@"vrm"];
            if([panel runModal]!=1){reply([NSDictionary dictionary],nil);return;}
            data=readCharacter(panel.URL.path.stringByResolvingSymlinksInPath,&err);picked=data;pickedFor=n;
        }else if([op isEqual:@"keep"]){
            NSData *chosen=pickedFor==n?picked:nil;picked=nil;
            if(!chosen||!privateDirectory(@"Characters")||!writePrivate(chosen,path))err=@"Could not save this character on your Mac. It will be gone when you quit.";
        }else if([op isEqual:@"discard"]){
            picked=nil;
        }else if([op isEqual:@"clear"]){
            picked=nil;
            if([files() fileExistsAtPath:path]&&![files() removeItemAtPath:path error:NULL])err=@"Could not remove this character.";
        }else err=@"Invalid character request.";
        if(err)reply(nil,err);
        else if(data)reply(@{@"body":[data base64EncodedStringWithOptions:0]},nil);
        else reply([NSDictionary dictionary],nil);
        return;
    }
    if([action isEqual:@"login"]){
        if(active[n]){reply(nil,@"Wait for this desk to finish.");return;}
        [prefs setBool:NO forKey:key(@"manual",n)];
        if(n==2)[prefs setBool:YES forKey:key(@"direct",n)];
        if(openHelper([@"Connect " stringByAppendingString:toolName(n)]))reply([NSDictionary dictionary],nil);
        else reply(nil,@"Could not open the setup window.");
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
            [prefs setBool:NO forKey:key(@"direct",n)];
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
        if(![kind isEqual:@"cli"] || (n!=0&&n!=3) || (![access isEqual:@"read"]&&![access isEqual:@"edit"]) ||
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
                if([kind isEqual:@"folder"]){
                    result=dispatchFile(n,prompt,&error);
                    if(result&&n==1&&wakeSettings())
                        result=@{@"ticket":result[@"ticket"],@"woke":[NSNumber numberWithBool:[self wake:result[@"ticket"] prompt:prompt]]};
                }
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
