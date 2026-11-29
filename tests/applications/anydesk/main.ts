import { AnyDesk } from "../../../mod";
import { AccessorProtocol } from "../../../types/filesystem/accessor";
import { testReadConfig, testReadTrace } from "../../test";

function main() {
    console.log('Running AnyDesk tests....');
    console.log(' Starting live test....');
    const results = new AnyDesk(AccessorProtocol.Host, "host:", "../../test_data/anydesk");
    const hits = results.traceFiles();
    if (hits.length !== 2872) {
        throw `Got ${hits.length} rows. Expected 2872`;
    }
    const configs = results.configs();
    if (configs.length !== 2) {
        throw `Got ${hits.length} rows. Expected 2`;
    }

    if (hits[ 0 ]?.account !== "cipice2205@dotxan.com") {
        throw `Got ${hits[ 0 ]?.account} account. Expected 'cipice2205@dotxan.com'`;
    }
    if (hits[ 0 ].version !== "7.1.0") {
        throw `Got version ${hits[ 0 ].version}. Expected '7.1.0'`;
    }
    if (hits[ 0 ].id !== "633952986") {
        throw `Got ID ${hits[ 0 ].id}. Expected '633952986'`;
    }
    console.log(' Live test passed! 🥳\n');

    console.log(' Starting Trace tests....');
    testReadTrace();
    console.log(' All Trace tests passed! 🥳\n');

    console.log(' Starting Config tests....');
    testReadConfig();
    console.log(' All Config tests passed! 🥳\n');


    console.log('All AnyDesk tests passed! 🥳💃🕺');
}

main();