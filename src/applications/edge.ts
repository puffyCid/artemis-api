import { BrowserType } from "../../types/applications/chromium";
import { AccessorProtocol } from "../../types/filesystem/accessor";
import { Chromium } from "./chromium/cr";

/**
 * Class to extract Edge browser information. Since Edge is based on Chromium we can leverage the existing Chromium artifacts to parse Edge info
 */
export class Edge extends Chromium {

    /**
     * Construct a `Edge` object that can be used to parse browser data
   * @param unfold Attempt to parse URLs. Default is `false`
   * @param [protocol=AccessorProtocol.Host] `AccessorProtocol` to use. Default is `AccessorProtocol.Host`
   * @param [source_path="host:"] Source of `Chrome` data. Default is `host:` which is live system.
   * @param alt_path Optional alternative path to directory contain `Chrome` data
     * @returns `Edge` instance class
     */
    constructor (unfold = false, protocol = AccessorProtocol.Host, source_path = "host:", alt_path?: string) {
        super(unfold, protocol, source_path, BrowserType.EDGE, alt_path);
    }
}