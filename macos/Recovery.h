// Private, local snapshots alongside Projects.json. These paths never come
// from a project, user-selected agent folder, or provider response.
#include <time.h>

static NSString *privateDirectory(NSString *name){
    NSString *dir=join(store.stringByDeletingLastPathComponent,name);
    struct stat m;
    const char *path=dir.fileSystemRepresentation;
    if((mkdir(path,0700) && errno!=EEXIST) || lstat(path,&m) ||
       !S_ISDIR(m.st_mode) || m.st_uid!=getuid() || chmod(path,0700))return nil;
    return dir;
}
static NSString *recoveryDirectory(void){return privateDirectory(@"Recovery");}
static BOOL writePrivate(NSData *data, NSString *path){
    if(!data || !path)return NO;
    struct stat m;
    if(!lstat(path.fileSystemRepresentation,&m) && (!S_ISREG(m.st_mode) || m.st_uid!=getuid() || m.st_nlink!=1))return NO;
    return [data writeToFile:path atomically:YES] && !chmod(path.fileSystemRepresentation,0600);
}
static BOOL isWorkspace(id state){
    return [state isKindOfClass:[NSDictionary class]] && [state[@"projects"] isKindOfClass:[NSArray class]];
}
static BOOL isAutomatic(NSString *name){
    const char *s=name.UTF8String;
    return s && strlen(s)==20 && !strncmp(s,"auto-",5) &&
      strspn(s+5,"0123456789")==10 && !strcmp(s+15,".json");
}
static BOOL isCheckpoint(NSString *name){
    const char *s=name.UTF8String;
    return s && strlen(s)==46 && !strncmp(s,"save-",5) &&
      strspn(s+5,"0123456789abcdefABCDEF-")==36 && !strcmp(s+41,".json");
}
static NSArray *listSnapshots(NSString *dir){
    if(!dir)return nil;
    NSArray *names=[files() contentsOfDirectoryAtPath:dir error:NULL];
    if(!names)return nil;
    names=[names sortedArrayUsingSelector:@selector(compare:)];
    NSMutableArray *items=[NSMutableArray array];
    for(NSUInteger i=0;i<names.count;i++){
        NSString *name=names[i];
        if(!isAutomatic(name)&&!isCheckpoint(name))continue;
        struct stat st;
        if(lstat(join(dir,name).fileSystemRepresentation,&st) || !S_ISREG(st.st_mode) ||
           st.st_uid!=getuid() || st.st_nlink!=1)continue;
        [items addObject:@{@"name":name,@"at":@((long)st.st_mtimespec.tv_sec*1000),
          @"size":@((long)st.st_size),@"manual":@(isCheckpoint(name))}];
    }
    return items;
}
static BOOL checkpoint(NSData *data, BOOL manual){
    NSString *dir=recoveryDirectory();
    if(!dir)return NO;
    long now=(long)time(NULL);
    NSString *name=manual?[NSString stringWithFormat:@"save-%@.json",[NSUUID UUID].UUIDString]:
      [NSString stringWithFormat:@"auto-%010ld.json",now-now%900];
    if(!writePrivate(data,join(dir,name)))return NO;
    // Keep the newest 24 active quarter-hour windows. Never prune a manual copy.
    static long lastWindow=-1;
    if(!manual && lastWindow!=now/900){
        NSArray *items=listSnapshots(dir);
        if(!items)return NO;
        NSUInteger count=0;
        for(NSUInteger i=items.count;i>0;i--){
            NSString *entry=items[i-1][@"name"];
            if(isAutomatic(entry) && ++count>24 &&
               ![files() removeItemAtPath:join(dir,entry) error:NULL])return NO;
        }
        lastWindow=now/900;
    }
    return YES;
}
static NSDictionary *snapshotNamed(NSString *name){
    NSString *dir=recoveryDirectory();
    NSArray *items=listSnapshots(dir);
    for(NSUInteger i=0;i<items.count;i++){
        if(![name isEqualToString:items[i][@"name"]])continue;
        id state=decode([NSData dataWithContentsOfFile:join(dir,name)]);
        return isWorkspace(state)?state:nil;
    }
    return nil;
}
