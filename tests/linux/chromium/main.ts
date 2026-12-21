import { Chromium } from "../../../mod";
import { testChromium } from "../../test";

function main() {
  console.log('Running Linux Chromium tests....');
  console.log(' Starting live test....');
  const chromium_client = new Chromium();

  const history_hits = chromium_client.history();
  if (history_hits.length !== 0 && history_hits[ 0 ]?.url === "") {
    console.error(`Missing URL for ${history_hits[ 0 ].url}`);
    throw "missing history url";
  }

  console.log(' Live test passed! 🥳\n');
  console.log(' Starting Chromium test....');
  testChromium();

  console.log(' Chromium info test passed! 🥳');

  console.log('All Linux Chromium tests passed! 🥳💃🕺');

}

main();
