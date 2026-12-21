---
sidebar_position: 3
---

# CLI Options

Artemis is designed to have a very simple CLI menu. The CLI allows you to quickly get started with parsing forensic data.

## Running Artemis

Once you have [installed](./installation.md) artemis you can access its help
menu with the command below:

```
artemis -h
A cross platform forensic parser

Usage: artemis [OPTIONS] [COMMAND]

Commands:
  acquire  Acquire forensic artifacts
  disk     View a disk image info
  help     Print this message or the help of the given subcommand(s)

Options:
  -t, --toml <TOML>              Full path to TOML collector
  -l, --logging <LOGGING>        Logging level (error, warn, info, debug, trace) [default: warn]
  -d, --decode <DECODE>          Base64 encoded TOML file
  -j, --javascript <JAVASCRIPT>  Full path to JavaScript file
  -h, --help                     Print help
  -V, --version                  Print version
```

## Collecting Artifacts

The easiest way to start collecting forensic artifacts is to use the `acquire`
command. This will allow you to select specific artifacts.

For example for macOS a user can acquire any of the artifacts below:

```
artemis acquire -h
Acquire forensic artifacts

Usage: artemis acquire [OPTIONS] [COMMAND]

Commands:
  processes       Collect processes
  connections     Collect network connections
  filelisting     Pull filelisting
  systeminfo      Get systeminfo
  prefetch        windows: Parse Prefetch
  eventlogs       windows: Parse EventLogs
  shimdb          windows: Parse ShimDatabase
  registry        windows: Parse Registry
  userassist      windows: Parse Userassist
  shimcache       windows: Parse Shimcache
  shellbags       windows: Parse Shellbags
  amcache         windows: Parse Amcache
  shortcuts       windows: Parse Shortcuts
  usnjrnl         windows: Parse UsnJrnl
  bits            windows: Parse BITS
  srum            windows: Parse SRUM
  users-windows   windows: Parse Users
  search          windows: Parse Windows Search
  tasks           windows: Parse Windows Tasks
  services        windows: Parse Windows Services
  jumplists       windows: Parse Jumplists
  recyclebin      windows: Parse RecycleBin
  wmipersist      windows: Parse WMI Repository
  outlook         windows: Parse Outlook messages
  mft             windows: Parse MFT file
  users-macos     macos: Collect local users
  fsevents        macos: Parse FsEvents entries
  loginitems      macos: Parse LoginItems
  launchd         macos: Parse Launch Daemons and Agents
  groups-macos    macos: Collect local groups
  unifiedlogs     macos: Parse the Unified Logs
  sudologs-macos  macos: Parse Sudo log entries from Unified Logs
  spotlight       macos: Parse the Spotlight database
  sudologs-linux  linux: Grab Sudo logs
  journal         linux: Parse systemd Journal files
  logons          linux: Parse Logon files
  help            Print this message or the help of the given subcommand(s)

Options:
      --format <FORMAT>          Output format. JSON, JSONL, CSV, XML, Parquet, Sqlite, Discard, Console, or Timeline [default: JSONL]
      --output-dir <OUTPUT_DIR>  Optional output directory for storing results [default: ./tmp]
      --compress                 GZIP Compress results
      --start <START>            Start time to use when timelining. Requires timeline format
      --end <END>                End time to use when timelining. Requires timeline format
  -h, --help                     Print help                Print version
```

To collect a process listing you would type:

```
artemis acquire processes
```

### Disk Image Support

Artemis supports parsing data from disk images. Currently artemis supports the following disk images

- QCOW2
- Raw
- VHDX

Artemis supports the following filesystems on disk images:

- ext4
- ntfs

#### Parsing Disk Images

Disk images can be parsed by appending the disk type to the artifact.

For example, the command below will descend the file system to parse all Amcache.hve files in the disk image.  

`artemis acquire amcache --alt-file vhdx:/home/analyst/Downloads/windows.vhdx!Windows/**/Amcache.hve`

Artemis also supports viewing basic metadata on disk images, partitions, and filesystems.

For example, the command below will show metadata associated with NTFS file system.

`artemis disk filesystem --source raw:/home/analyst/Downloads/windows.raw`

```json
[
  {
    "source": "raw:/home/analyst/Downloads/max/ewf1",
    "partition_id": "Partition0",
    "volume_name": "",
    "major_version": 3,
    "minor_version": 1,
    "volume_flags": 0,
    "sector_size": 512,
    "cluster_size": 4096,
    "file_record_size": 1024,
    "size": 52670670848,
    "mft_byte_offset": 3221225472,
    "serial_number": "326c195b6c191b65",
  },
  {
    "source": "raw:/home/analyst/Downloads/max/ewf1",
    "partition_id": "Partition1",
    "volume_name": "",
    "major_version": 3,
    "minor_version": 1,
    "volume_flags": 0,
    "sector_size": 512,
    "cluster_size": 4096,
    "file_record_size": 1024,
    "size": 489684480,
    "mft_byte_offset": 163225600,
    "serial_number": "368aa47e8aa43c6d",
  }
]
```

#### Disk Image Filelisting 

Artemis supports producing filelistings from disk images using the `filelisting` artifact

The command below produces a filelisting for a QCOW2 disk image.

`artemis acquire --format sqlite filelisting --source qcow2:'/home/analyst/Downloads/ubuntu25.10'  --depth 99 --metadata`

## TOML Collections

If you want to collect multiple artifacts the easiest way to do that is to
create a TOML file and provide the TOML file to artemis. There are two (2) ways
to provide TOML collections:

- Provide the full path the TOML file on disk
- base64 encode a TOML file and provide that as an argument

The artemis source code provides several pre-made TOML collection files that can
used as examples.

For example on **macOS** we downloaded the
[processes.toml](https://github.com/puffycid/artemis/blob/main/forensics/tests/test_data/macos/processes.toml)
file from the artemis repo to the same directory as the **macOS** artemis binary
and ran using **sudo**

```
sudo ./artemis -t processes.toml
[artemis] Starting artemis collection!
[artemis] Finished artemis collection!
```

On **Windows** we downloaded the
[processes.toml](https://github.com/puffycid/artemis/blob/main/forensics/tests/test_data/windows/processes.toml)
file from the artemis repo to the same directory as the **Windows** artemis
binary and ran using **Administrator** privileges

```
artemis.exe -t processes.toml
[artemis] Starting artemis collection!
[artemis] Finished artemis collection!
```

Both `processes.toml` files tell artemis to output the results to a directory
called `tmp/process_collection` in the current directory and output using jsonl
format

```
./tmp
└── process_collection
    └── d7f89e7b-fcd8-42e8-8769-6fe7eaf58bee.jsonl
```

To run the same collection except as a base64 encoded string on **macOS** we can
do the following:

```
sudo ./artemis -d c3lzdGVtID0gIm1hY29zIgoKW291dHB1dF0KbmFtZSA9ICJwcm9jZXNzX2NvbGxlY3Rpb24iCmRpcmVjdG9yeSA9ICIuL3RtcCIKZm9ybWF0ID0gImpzb25sIgpjb21wcmVzcyA9IGZhbHNlCmVuZHBvaW50X2lkID0gImFiZGMiCmNvbGxlY3Rpb25faWQgPSAxCm91dHB1dCA9ICJsb2NhbCIKCltbYXJ0aWZhY3RzXV0KYXJ0aWZhY3RfbmFtZSA9ICJwcm9jZXNzZXMiICMgTmFtZSBvZiBhcnRpZmFjdApbYXJ0aWZhY3RzLnByb2Nlc3Nlc10KbWV0YWRhdGEgPSB0cnVlICMgR2V0IGV4ZWN1dGFibGUgbWV0YWRhdGEKbWQ1ID0gdHJ1ZSAjIE1ENSBhbGwgZmlsZXMKc2hhMSA9IGZhbHNlICMgU0hBMSBhbGwgZmlsZXMKc2hhMjU2ID0gZmFsc2UgIyBTSEEyNTYgYWxsIGZpbGVz
[artemis] Starting artemis collection!
[artemis] Finished artemis collection!
```

On **Windows** it would be (using **Administrator** privileges again):

```
artemis.exe -d c3lzdGVtID0gIndpbmRvd3MiCgpbb3V0cHV0XQpuYW1lID0gInByb2Nlc3Nlc19jb2xsZWN0aW9uIgpkaXJlY3RvcnkgPSAiLi90bXAiCmZvcm1hdCA9ICJqc29uIgpjb21wcmVzcyA9IGZhbHNlCmVuZHBvaW50X2lkID0gImFiZGMiCmNvbGxlY3Rpb25faWQgPSAxCm91dHB1dCA9ICJsb2NhbCIKCltbYXJ0aWZhY3RzXV0KYXJ0aWZhY3RfbmFtZSA9ICJwcm9jZXNzZXMiICMgTmFtZSBvZiBhcnRpZmFjdApbYXJ0aWZhY3RzLnByb2Nlc3Nlc10KbWV0YWRhdGEgPSB0cnVlICMgR2V0IGV4ZWN1dGFibGUgbWV0YWRhdGEKbWQ1ID0gdHJ1ZSAjIE1ENSBhbGwgZmlsZXMKc2hhMSA9IGZhbHNlICMgU0hBMSBhbGwgZmlsZXMKc2hhMjU2ID0gZmFsc2UgIyBTSEEyNTYgYWxsIGZpbGVz
[artemis] Starting artemis collection!
[artemis] Finished artemis collection!
```

### Remote TOML Collections

You can also point artemis to a remote TOML file hosted on an external server. For example if you point artemis to the [URL](https://raw.githubusercontent.com/puffycid/artemis/refs/heads/main/forensics/tests/test_data/windows/processes.toml) below it will collect a process listing.

```
artemis -t https://raw.githubusercontent.com/puffycid/artemis/refs/heads/main/forensics/tests/test_data/windows/processes.toml
```

## JavaScript Collections

You can also execute JavaScript code using artemis.

```javascript
function getProcesses(md5, sha1, sha256, binary_info) {
  const hashes = {
    md5,
    sha1,
    sha256,
  };
  const data = js_get_processes(
    JSON.stringify(hashes),
    binary_info,
  );
  const results = JSON.parse(data);
  return results;
}

function main() {
  const md5 = false;
  const sha1 = false;
  const sha256 = false;
  const binary_info = false;
  const proc_list = getProcesses(md5, sha1, sha256, binary_info);
  console.log(proc_list[0].full_path);
  return proc_list;
}
main();
```

To execute the above code

```
artemis -j vanilla.js
[artemis] Starting artemis collection!
[runtime]: "/usr/libexec/nesessionmanager"
[artemis] Finished artemis collection!
```

Collecting data via JavaScript is a bit more complex than other methods. But it
provides a lot of flexibility on what you can do with the data.

See the section on [Scripting](../Intro/Scripting/boa.md) to learn more!
