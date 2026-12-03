import { AnyDesk } from "../../../mod";
import { testAnyDesk } from "../../../src/applications/anydesk/rmm";

function main() {
    console.log('Running AnyDesk tests....');
    console.log(' Starting live test....');
    const results = new AnyDesk();
    const hits = results.traceFiles();
    if (hits.length !== 0 && hits[ 0 ]?.message === "") {
        throw hits[ 0 ];
    }
    console.log(' Live test passed! 🥳\n');

    console.log(`  Started AnyDesk tests...`);
    testAnyDesk();

    console.log('All AnyDesk tests passed! 🥳💃🕺');
}

main();