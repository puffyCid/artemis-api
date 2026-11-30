import { LevelDbEntry, LevelManifest } from "../../../types/applications/level";
import { DirEntry, SourceHandle } from "../../../types/filesystem/accessor";
import { Accessor } from "../../filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { readTextFile } from "../../filesystem/files";
import { DirectoryTree, isFileEntry } from "../../filesystem/tree";
import { ApplicationError } from "../errors";
import { parseLdb } from "./table";
import { parseWal, parseWalManifest } from "./wal";

/**
 * A class to parse a directory containing Level database files
 */
export class LevelDb {
    private accessor;
    private source: SourceHandle;
    private base: DirEntry;
    private tree: DirectoryTree | FileError;

    constructor (base: DirEntry, accessor: Accessor, handle: SourceHandle) {
        this.base = base;
        this.source = handle;
        this.accessor = accessor;
        this.tree = DirectoryTree.fromEntry(this.accessor, this.source, this.base);
    }

    /**
     * Determine the active manifest file for the level database
     * @returns Current manifest file
     */
    public current(): string | ApplicationError {
        if (this.tree instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `Could not get base of LevelDB directory: ${this.tree}`);
        }
        const file = this.tree.file("CURRENT");
        if (file instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `Could not get CURRENT file of LevelDB directory: ${file}`);
        }

        const text = readTextFile(file.handle);
        if (text instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `could not read '${file.meta.display_path}': ${text}`);
        }

        return text.trim();
    }

    /**
     * Parse the LevelDb manifest
     * @returns Array of `LevelManifest` or `ApplicationError`
     */
    public manifest(): LevelManifest[] | ApplicationError {
        const manifest = this.current();
        if (manifest instanceof ApplicationError) {
            return manifest;
        }
        if (this.tree instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `Could not get base of LevelDB directory: ${this.tree}`);
        }
        const file = this.tree.file(manifest);
        if (file instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `Could not get '${manifest}' file of LevelDB directory: ${file}`);
        }

        return parseWalManifest(file, this.accessor, this.source);
    }

    /**
     * Parse the write ahead log for the level database
     * @returns Array of `LevelDbEntry` or `ApplicationError`
     */
    public wal(): LevelDbEntry[] | ApplicationError {
        if (this.tree instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `Could not get base of LevelDB directory: ${this.tree}`);
        }

        const matches = this.tree.glob("*.log");
        if (matches instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `could not glob for logs at '${this.base.meta.display_path}'`);
        }

        let values: LevelDbEntry[] = [];
        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const data = parseWal(entry, this.accessor, this.source);
            if (data instanceof ApplicationError) {
                console.warn(`Failed to parse '${entry.meta.display_path}': ${data}`);
                continue;
            }
            values = values.concat(data);
        }

        return values;
    }

    /**
     * Parse all of the level database tables
     * @returns Array of `LevelDbEntry` or `ApplicationError`
     */
    public tables(): LevelDbEntry[] | ApplicationError {
        if (this.tree instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `Could not get base of LevelDB directory: ${this.tree}`);
        }

        const matches = this.tree.glob("*.ldb");
        if (matches instanceof FileError) {
            return new ApplicationError(`LEVELDB`, `could not glob for ldb at '${this.base.meta.display_path}'`);
        }

        let values: LevelDbEntry[] = [];
        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const data = parseLdb(entry, this.accessor, this.source);
            if (data instanceof ApplicationError) {
                console.warn(`Failed to parse '${entry.meta.display_path}': ${data}`);
                continue;
            }
            values = values.concat(data);
        }
        return values;
    }
}