import { FireFox, Format, Output, OutputType } from "../../../mod";
import { testFirefox } from "../../test";

function main() {
    console.log('Running Firefox tests....');
    console.log(' Starting live test....');
    const client = new FireFox();
    const out: Output = {
        name: "firefox_test",
        directory: "./tmp",
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        destination: OutputType.LOCAL
    };
    client.retrospect(out);


    console.log(' Live test passed! 🥳\n');

    console.log('Starting Firefox tests....');
    testFirefox();
    console.log(' Firefox Firefox tests passed! 🥳\n');

}

main();
