import { OneDrive } from "../../../mod";
import { testOneDrive } from "../../test";

function main() {
  console.log('Running macOS OneDrive tests....');
  console.log(' Starting live test....');
  const client = new OneDrive();
  if (client.accounts().length === 0) {
    console.info('No OneDrive application!');
  }
  const keys = client.keys();
  if (client.keys().length !== 0 && keys.length === 0) {
    throw console.error(`No keys found?`);
  }
  console.log(' Live test passed! 🥳\n');

  console.log(' Starting OneDrive Mock tests....');
  testOneDrive();
  console.log(' All OneDrive Mock tests passed! 🥳\n');

  console.log('All macOS OneDrive tests passed! 🥳💃🕺');
}

main();
