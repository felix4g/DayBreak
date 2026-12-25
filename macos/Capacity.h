// Plan limits as the providers report them. Nothing here is estimated and no
// check runs a model. A missing seat or window means the value is unknown.
static NSDictionary *dictOf(id x){return [x isKindOfClass:[NSDictionary class]]?x:nil;}
static NSNumber *numOf(id x){return [x isKindOfClass:[NSNumber class]]?x:nil;}
static NSDictionary *limitWindow(NSString *name,double used,NSNumber *resets){
    NSMutableDictionary *w=[NSMutableDictionary dictionary];
    w[@"name"]=name;w[@"used"]=[NSNumber numberWithInteger:(NSInteger)(fmax(0,used)+.5)];
    if(resets)w[@"resetsAt"]=resets;
    return w;
}
static void saveLimits(NSInteger n,NSArray *windows,BOOL limited,NSNumber *resets){
    NSMutableDictionary *r=[NSMutableDictionary dictionary];
    r[@"at"]=[NSNumber numberWithLong:(long)time(NULL)];
    r[@"limited"]=[NSNumber numberWithBool:limited];
    r[@"windows"]=windows?:@[];
    if(resets)r[@"resetsAt"]=resets;
    [prefs setObject:readText(encode(r)) forKey:key(@"limits",n)];
}
// Drop anything whose reset time has passed. It says nothing about now.
static NSDictionary *savedLimits(NSInteger n){
    NSDictionary *r=dictOf(decode(bytes(str([prefs stringForKey:key(@"limits",n)]))));
    if(!r)return nil;
    long now=(long)time(NULL);
    NSMutableArray *windows=[NSMutableArray array];NSArray *all=r[@"windows"];
    for(NSUInteger i=0;i<all.count;i++){
        NSNumber *end=numOf(all[i][@"resetsAt"]);
        if(!end||[end integerValue]>now)[windows addObject:all[i]];
    }
    NSNumber *end=numOf(r[@"resetsAt"]);
    // Without a reset time, stop trusting a block after an hour.
    BOOL limited=[r[@"limited"] boolValue]&&(end?[end integerValue]>now:now-[r[@"at"] integerValue]<3600);
    NSMutableDictionary *out=[NSMutableDictionary dictionary];
    out[@"at"]=r[@"at"];out[@"limited"]=[NSNumber numberWithBool:limited];out[@"windows"]=windows;
    if(limited&&end)out[@"resetsAt"]=end;
    return out;
}
// Claude Code reports its plan windows with each reply.
static void readClaudeLimits(NSDictionary *info){
    if(!info)return;
    NSDictionary *all=dictOf(info[@"unifiedWindows"]);
    NSMutableArray *windows=[NSMutableArray array];
    NSArray *ids=@[@"five_hour",@"seven_day"],*names=@[@"5-hour",@"Weekly"];
    for(NSUInteger i=0;i<ids.count;i++){
        NSDictionary *w=dictOf(all[ids[i]]);NSNumber *used=numOf(w[@"utilization"]);
        if(used)[windows addObject:limitWindow(names[i],[used doubleValue]*100,numOf(w[@"resetsAt"]))];
    }
    saveLimits(0,windows,[info[@"status"] isEqual:@"rejected"],numOf(info[@"resetsAt"]));
}
static NSString *windowName(NSNumber *minutes,NSString *fallback){
    long m=(long)[minutes integerValue];
    if(m<=0)return fallback;
    if(m>=10000&&m<=10160)return @"Weekly";
    return m%1440==0?[NSString stringWithFormat:@"%ld-day",m/1440]:[NSString stringWithFormat:@"%ld-hour",(m+30)/60];
}
static void readCodexLimits(NSDictionary *result){
    NSDictionary *r=dictOf(result[@"rateLimits"]);
    if(!r)return;
    NSMutableArray *windows=[NSMutableArray array];NSNumber *resets=nil;
    NSArray *ids=@[@"primary",@"secondary"],*names=@[@"Primary",@"Secondary"];
    for(NSUInteger i=0;i<ids.count;i++){
        NSDictionary *w=dictOf(r[ids[i]]);NSNumber *used=numOf(w[@"usedPercent"]),*end=numOf(w[@"resetsAt"]);
        if(!used)continue;
        [windows addObject:limitWindow(windowName(numOf(w[@"windowDurationMins"]),names[i]),[used doubleValue],end)];
        // Work can resume only after every full window has reset.
        if([used integerValue]>=100&&end&&[end integerValue]>[resets integerValue])resets=end;
    }
    NSNumber *allowed=numOf(result[@"ordinaryUsageAllowed"]);
    BOOL limited=str(r[@"rateLimitReachedType"]).length||(allowed&&![allowed boolValue]);
    saveLimits(3,windows,limited,resets);
}
// Ask the installed Codex for its limits over its local protocol. The input
// stays open until it answers, because it stops when the input closes.
static void refreshCodexLimits(void){
    static long last=0;long now=(long)time(NULL);
    @synchronized(stamps){if(last&&now-last<30)return;last=now;}
    NSString *cmd=findCLI(3);int fds[2];
    if(!cmd||![mode(3) isEqual:@"cli"]||pipe(fds))return;
    fcntl(fds[1],F_SETFD,FD_CLOEXEC);
    NSString *out=join(NSTemporaryDirectory(),[NSUUID UUID].UUIDString);
    const char *ask="{\"id\":1,\"method\":\"initialize\",\"params\":{\"clientInfo\":{\"name\":\"daybreak\",\"version\":\"2\"}}}\n"
        "{\"method\":\"initialized\"}\n{\"id\":2,\"method\":\"account/rateLimits/read\"}\n";
    NSFileHandle *input=[[NSFileHandle alloc]initWithFileDescriptor:fds[0] closeOnDealloc:YES],*output=nil;
    BOOL ready=write(fds[1],ask,strlen(ask))==(ssize_t)strlen(ask)&&[files() createFileAtPath:out contents:bytes(@"") attributes:nil];
    if(ready)output=[NSFileHandle fileHandleForWritingAtPath:out];
    if(output){
        NSTask *cli=[NSTask new];cli.executableURL=[NSURL fileURLWithPath:cmd];cli.arguments=@[@"app-server"];
        cli.currentDirectoryURL=[NSURL fileURLWithPath:NSTemporaryDirectory()];cli.environment=cliEnvironment();
        cli.standardInput=input;cli.standardOutput=output;cli.standardError=[NSFileHandle fileHandleWithNullDevice];
        if([cli launchAndReturnError:NULL]){
            BOOL done=NO;
            for(int i=0;i<150&&!done;i++){
                BOOL alive=cli.isRunning;usleep(100000);
                NSArray *lines=[readText([NSData dataWithContentsOfFile:out]) componentsSeparatedByString:@"\n"];
                for(NSUInteger j=0;j<lines.count;j++){
                    NSDictionary *msg=dictOf(decode(bytes(lines[j])));
                    if([numOf(msg[@"id"]) integerValue]!=2)continue;
                    readCodexLimits(dictOf(msg[@"result"]));done=YES;
                }
                if(!alive)break;
            }
            stopTask(cli);
        }
        [output closeFile];
    }
    close(fds[1]);[files() removeItemAtPath:out error:NULL];
}
static NSDictionary *capacity(void){
    refreshCodexLimits();
    NSMutableDictionary *all=[NSMutableDictionary dictionary];
    for(NSInteger n=0;n<4;n+=3){NSDictionary *r=savedLimits(n);if(r)all[[NSString stringWithFormat:@"%ld",(long)n]]=r;}
    return all;
}
// The CLIs explain an exhausted plan only in their output.
static BOOL limitText(NSString *text){
    NSString *s=text.lowercaseString;const char *c=s.UTF8String;
    return c&&(strstr(c,"hit your limit")||strstr(c,"usage limit")||strstr(c,"session limit")||strstr(c,"weekly limit")||
        strstr(c,"spend limit")||strstr(c,"out of credits")||strstr(c,"usage_limit_reached")||strstr(c,"usagelimitexceeded"));
}
static NSString *limitError(NSInteger n){
    NSDictionary *known=savedLimits(n);
    if(![known[@"limited"] boolValue])saveLimits(n,known[@"windows"],YES,nil);
    return [NSString stringWithFormat:@"Limit reached. %@ has no plan usage left right now. Another desk can take this over.",toolName(n)];
}
