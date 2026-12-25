// One owner-selected project folder shared by the local agents. Claude Code and
// Codex run inside it with their own sandboxes. Synced agents can open the same
// folder only if the owner grants that in their apps.
static BOOL within(NSString *path,NSString *root){
    return root.length && ([path isEqual:root] || [path hasPrefix:[root stringByAppendingString:@"/"]]);
}
// Refuse broad or private locations. A project folder is always more specific.
static BOOL workspaceAllowed(NSString *path){
    NSString *home=NSHomeDirectory().stringByResolvingSymlinksInPath;
    struct stat m;
    if(!path.length || lstat(path.fileSystemRepresentation,&m) || !S_ISDIR(m.st_mode) || m.st_uid!=getuid() ||
       access(path.fileSystemRepresentation,R_OK|W_OK|X_OK))return NO;
    if([path isEqual:home] || !within(path,home))return NO;
    NSArray *broad=@[@"Desktop",@"Documents",@"Downloads",@"Movies",@"Music",@"Pictures",@"Public",@"Applications"];
    for(NSUInteger i=0;i<broad.count;i++)if([path isEqual:join(home,broad[i])])return NO;
    if(within(path,join(home,@"Library")) && !within(path,join(home,@"Library/CloudStorage")))return NO;
    // Hidden folders under home hold sign-ins and tool settings.
    const char *rest=path.fileSystemRepresentation+strlen(home.fileSystemRepresentation);
    if(strstr(rest,"/."))return NO;
    // Task folders carry requests, so keep them outside the shared files.
    for(NSInteger n=1;n<3;n++){
        NSString *task=folderFor(n).stringByResolvingSymlinksInPath;
        if(task.length && (within(path,task)||within(task,path)))return NO;
    }
    return YES;
}
static NSString *workspacePath(void){
    NSString *path=[prefs stringForKey:@"workspace"];
    return workspaceAllowed(path)?path:nil;
}
static NSDictionary *workspaceInfo(void){
    NSString *path=workspacePath();
    if(!path)return [NSDictionary dictionary];
    return @{@"name":path.lastPathComponent,@"id":str([prefs stringForKey:@"workspace-id"])};
}
static BOOL chooseWorkspace(NSString **err){
    NSOpenPanel *panel=[NSOpenPanel openPanel];
    panel.message=@"Choose one project folder for the team. Claude Code and Codex can create, change and delete files in it and run commands there.";
    panel.canChooseDirectories=YES;panel.canChooseFiles=NO;panel.canCreateDirectories=YES;
    panel.allowsMultipleSelection=NO;panel.prompt=@"Use as workspace";
    if([panel runModal]!=1){*err=@"Workspace selection canceled.";return NO;}
    NSString *path=panel.URL.path.stringByResolvingSymlinksInPath;
    if(!workspaceAllowed(path)){
        *err=@"Choose a dedicated project folder in your home folder, separate from the Grok Bot and Muse task folders.";return NO;
    }
    [prefs setObject:path forKey:@"workspace"];
    [prefs setObject:[NSUUID UUID].UUIDString forKey:@"workspace-id"];
    return YES;
}
// Claude Code's macOS sandbox limits commands to this folder. Project settings
// are not loaded, so a file written by one agent cannot add hooks to the next.
static NSArray *workspaceArguments(NSInteger n,BOOL edit){
    if(n==3)return @[@"exec",@"--json",@"--ephemeral",@"--skip-git-repo-check",@"--sandbox",
        edit?@"workspace-write":@"read-only",@"--ignore-user-config",@"-"];
    NSString *settings=@"{\"sandbox\":{\"enabled\":true,\"failIfUnavailable\":true,\"autoAllowBashIfSandboxed\":true,"
        "\"allowUnsandboxedCommands\":false,\"filesystem\":{\"denyRead\":[\"~/.ssh\",\"~/.aws\",\"~/.gnupg\",\"~/.config/gh\","
        "\"~/.netrc\",\"~/.codex\",\"~/Library/Application Support\",\"~/Library/Keychains\"]}}}";
    NSMutableArray *args=[NSMutableArray array];
    [args addObjectsFromArray:@[@"-p",@"--output-format",@"stream-json",@"--verbose",@"--tools",edit?@"Read,Glob,Grep,Edit,Write,Bash,Agent":@"Read,Glob,Grep",
        @"--setting-sources",@"user",@"--strict-mcp-config",@"--no-session-persistence"]];
    if(edit)[args addObjectsFromArray:@[@"--permission-mode",@"acceptEdits",@"--settings",settings]];
    return args;
}
