import { Brave, Format, Output, OutputType } from "../../../mod";
import { testChromiumCache } from "../../test";

function main() {
    console.log('Running Brave tests....');
    console.log(' Starting live test....');
    const client = new Brave();
    const out: Output = {
        name: "brave_test",
        directory: "./tmp",
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        destination: OutputType.LOCAL
    };
    client.retrospect(out);


    console.log(' Live test passed! 🥳\n');

    console.log('Starting Brave Cache tests....');
    testChromiumCache();
    console.log(' Brave Cache tests passed! 🥳\n');

    console.log('All Brave Cache tests passed! 🥳💃🕺');
}

main();
