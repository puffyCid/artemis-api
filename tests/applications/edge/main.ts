import { Edge, Format, Output, OutputType } from "../../../mod";
import { testChromiumSessions } from "../../test";

function main() {
    console.log('Running Microsoft Edge tests....');
    console.log(' Starting live test....');
    const client = new Edge();
    const out: Output = {
        name: "edge_test",
        directory: "./tmp",
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        destination: OutputType.LOCAL
    };
    client.retrospect(out);


    console.log(' Live test passed! 🥳\n');

    console.log('Starting Microsoft Edge Sessions tests....');
    testChromiumSessions();
    console.log(' Microsoft Edge Sessions tests passed! 🥳\n');

    console.log('All Microsoft Edge tests passed! 🥳💃🕺');
}

main();
