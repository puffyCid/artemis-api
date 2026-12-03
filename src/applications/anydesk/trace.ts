import { AnyDeskProfile, TraceEntry } from "../../../types/applications/anydesk";
import { FileError } from "../../filesystem/errors";
import { readLines } from "../../filesystem/files";
import { isFileEntry } from "../../filesystem/tree";
import { NomError } from "../../nom/error";
import { takeUntil } from "../../nom/parsers";

/**
 * Function to parse AnyDesk trace files
 * @param path Path to trace file
 * @param user User profile info associated with AnyDesk
 * @returns Array of `TraceEntry`
 */
export function readTrace(profile: AnyDeskProfile, results: TraceEntry[], patterns: string[]): void {
    for (const pattern of patterns) {
        const matches = profile.tree.glob(pattern);

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }
            let offset = 0;
            const limit = 100;

            while (true) {
                const lines = readLines(entry.handle, offset, limit);
                if (lines instanceof FileError || lines.length === 0) {
                    break;
                }

                offset += lines.length;

                for (let line of lines) {
                    if (line.startsWith("*") || !line.includes(" ")) {
                        continue;
                    }

                    line = line.replaceAll("\u0000", " ");
                    line = line.trim();
                    let info = takeUntil(line, " ");
                    if (info instanceof NomError) {
                        continue;
                    }

                    const level = info.nommed as string;
                    info.remaining = (info.remaining as string).trimStart();

                    info = takeUntil(info.remaining, "  ");
                    if (info instanceof NomError) {
                        continue;
                    }
                    const timestamp = `${(info.nommed as string).replace(" ", "T")}Z`;
                    info.remaining = (info.remaining as string).trimStart();

                    info = takeUntil(info.remaining, " ");
                    if (info instanceof NomError) {
                        continue;
                    }
                    const component = info.nommed as string;
                    info.remaining = (info.remaining as string).trimStart();

                    info = takeUntil(info.remaining, " ");
                    if (info instanceof NomError) {
                        continue;
                    }
                    const code_function = info.nommed as string;
                    info.remaining = (info.remaining as string).trimStart();

                    info = takeUntil(info.remaining, " ");
                    if (info instanceof NomError) {
                        continue;
                    }
                    const pid = Number(info.nommed as string);
                    info.remaining = (info.remaining as string).trimStart();

                    info = takeUntil(info.remaining, " ");
                    if (info instanceof NomError) {
                        continue;
                    }
                    const ppid = Number(info.nommed as string);
                    info.remaining = (info.remaining as string).trimStart();

                    info = takeUntil(info.remaining, " ");
                    if (info instanceof NomError) {
                        continue;
                    }
                    let subfunction = info.nommed as string;

                    // Sometimes another number appears after ppid?
                    // Unsure what it is. Seen only in system anydesk.trace
                    // Subfunction appears after it
                    if (!isNaN(+subfunction)) {
                        info.remaining = (info.remaining as string).trimStart();
                        info = takeUntil(info.remaining, " ");
                        if (info instanceof NomError) {
                            continue;
                        }
                        subfunction = info.nommed as string;
                    }
                    info.remaining = (info.remaining as string).trimStart();

                    let log_message = "";
                    if (!(info.remaining as string).endsWith("-")) {
                        // Skip '-'
                        info = takeUntil(info.remaining, " ");
                        if (info instanceof NomError) {
                            continue;
                        }
                        info.remaining = (info.remaining as string).trim();
                        log_message = info.remaining as string;
                    }

                    const value: TraceEntry = {
                        message: log_message,
                        datetime: timestamp,
                        timestamp_desc: "Trace Entry",
                        artifact: "AnyDesk Trace Log",
                        data_type: "applications:anydesk:trace:entry",
                        evidence: entry.meta.display_path,
                        level,
                        entry_timestamp: timestamp,
                        component,
                        code_function,
                        pid,
                        ppid,
                        subfunction,
                        log_message,
                        account: profile.account,
                        version: profile.version,
                        id: profile.id
                    };
                    results.push(value);
                }

                // We have reached the end
                if (results.length < limit) {
                    break;
                }
            }
        }
    }
}
