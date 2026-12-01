import { BrowserType } from "../../types/applications/chromium";
import { AccessorProtocol } from "../../types/filesystem/accessor";
import { Chromium } from "./chromium/cr";
/**
 * Class to extract Comet browser information. Since Comet is based on Chromium we can leverage the existing Chromium artifacts to parse Comet info
 */
export class Comet extends Chromium {

  /**
   * Construct a `Comet` object that can be used to parse browser data
   * @param unfold Attempt to parse URLs. Default is `false`
   * @param [protocol=AccessorProtocol.Host] `AccessorProtocol` to use. Default is `AccessorProtocol.Host`
   * @param [source_path="host:"] Source of `Comet` data. Default is `host:` which is live system.
   * @param alt_path Optional alternative path to directory contain `Comet` data
   * @returns `Comet` instance class
   */
  constructor (unfold = false, protocol = AccessorProtocol.Host, source_path = "host:", alt_path?: string) {
    super(unfold, protocol, source_path, BrowserType.COMET, alt_path);
  }

}