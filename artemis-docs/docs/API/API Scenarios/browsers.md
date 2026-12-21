---
description: How to extract data from browsers
---

# Browser Artifacts

Artemis supports extracting forensic artifacts for a lot of different browser applications. Some notable browsers include:

- Chrome
- Edge
- Chromium
- FireFox
- Epiphany
- Falkon
- Safari

Example artifacts artemis supports include: URL history, cookies, bookmarks, preferences, and a lot more

Using the API we can easily extract all supported artifacts and timeline them into a format that we can then easily upload to [Timesketch](https://timesketch.org/).

## Retrospect

The easiest want to extract browser artifacts is to use the API function `retrospect`.  
This function has very similar capabilities as the tool [Hindsight](https://github.com/obsidianforensics/hindsight).  
It will automatically parse and extract all supported artifacts from a provided browser application.

An example is below:

```typescript
import { Chrome, Format, Output, OutputType, PlatformType } from "./artemis-api/mod";

function main() {
    // If we acquired a user's Chrome profile
    // We could also provide that as an alternative path
    // Ex: /home/analyst/Downloads/user1_chrome
    // This is optional
    const alt_path = undefined;
    // This is optional. The default value is false
    const unfold = false;

    const protocol = AccessorProtocol.Host;
    const source = "host:"

    // Initialize a Chrome application class
    // By default this will extract Chrome artifacts for all users on the `source` and `AccessorProtocol`
    // If the alt_path != undefined. That will override the default Chrome paths for the provided source
    // Ex: If alt_path = "/home/analyst/Downloads/user1_chrome" then that will override the default Chrome paths
    const chrome = new Chrome(unfold, protocol, source);

    // Since `retrospect` is handling everything
    // We have to specify how `retrospect` should output our data
    const out: Output = {
        /** Directory will be created if it does not exist */
        name: "chrome_info",
        /** Directory will be created if it does not exist */
        directory: "./tmp",
        /** JSONL is the easiest format to upload to Timesketch */
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        /** Artemis also supports uploading to GCP, AZURE, and AWS */
        destination: OutputType.LOCAL
    };

    // Now timeline all supported artifacts
    chrome.retrospect(out);
}

main();
```

Now we can compile the code above to JavaScript using [esbuild](https://esbuild.github.io/) and then run with artemis!

- esbuild --bundle --outfile=main.js main.ts
- artemis -j main.js

You should get output at `./tmp/chrome_info`.

### Multi Browser Support

Retrospect supports additional browsers besides Chromium based browsers. You can run against all browsers supported by artemis!

```typescript
import { Chrome, Firefox, Chromium, Edge, Epiphany, Falkon, 
         Format, Output, OutputType, PlatformType } from "./artemis-api/mod";

function main() {
    // If we acquired a user's Chrome profile
    // We could also provide that as an alternative path
    // Ex: /home/analyst/Downloads/user1_chrome
    // This is optional
    const alt_path = undefined;
    // This is optional. The default value is false
    const unfold = false;

    const protocol = AccessorProtocol.Host;
    const source = "host:"

    // Initialize a Chrome application class
    // By default this will extract Chrome artifacts for all users on the `source` and `AccessorProtocol`
    // If the alt_path != undefined. That will override the default Chrome paths for the provided source
    // Ex: If alt_path = "/home/analyst/Downloads/user1_chrome" then that will override the default Chrome paths
    const chrome = new Chrome(unfold, protocol, source);

    const fire = new Firefox();
    const edge = new Edge();
    const chromium = new Chromium();
    // Epiphany only supports the Linux platform.
    // But we can also provide an alt_path if we want to parse on a non-linux platform
    const epiphany = new Epiphany();
    const falkon = new Falkon();

    // Since `retrospect` is handling everything
    // We have to specify how `retrospect` should output our data
    const out: Output = {
        /** Directory will be created if it does not exist */
        name: "browsers_info",
        /** Directory will be created if it does not exist */
        directory: "./tmp",
        /** JSONL is the easiest format to upload to Timesketch */
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        /** Artemis also supports uploading to GCP, AZURE, and AWS */
        destination: OutputType.LOCAL
    };

    // Now timeline all supported artifacts for all browsers!
    chrome.retrospect(out);
    edge.retrospect(out);
    fire.retrospect(out);
    chromium.retrospect(out);
    epiphany.retrospect(out);
    falkon.retrospect(out);
}

main();
```

Now we can compile the code above to JavaScript using [esbuild](https://esbuild.github.io/) and then run with artemis!

- esbuild --bundle --outfile=main.js main.ts
- artemis -j main.js

You should get output at `./tmp/browsers_info`.

:::info

You can shrink to size of you JavaScript script by using the minify option in esbuild
- esbuild --minify --bundle --outfile=main.js main.ts

:::

### Unfold

Artemis has one optional feature that can be used to enhance browser artifacts. This feature is called `unfold`.  
Unfold is a URL parser that attempts to extract data in URLs. It is very similar to the tool [unfurl](https://github.com/obsidianforensics/unfurl).  
By default unfold is **disabled**.  

But enabling unfold is very easy! Just add it as an parameter when initializing a browser artifact class.

An example is below:
```typescript
import { Chrome, Format, Output, OutputType, PlatformType } from "./artemis-api/mod";

function main() {
    // If we acquired a user's Chrome profile
    // We could also provide that as an alternative path
    // Ex: /home/analyst/Downloads/user1_chrome
    // This is optional
    const alt_path = undefined;
    // This is optional. The default value is false
    const unfold = false;

    const protocol = AccessorProtocol.Host;
    const source = "host:"

    // Initialize a Chrome application class
    // By default this will extract Chrome artifacts for all users on the `source` and `AccessorProtocol`
    // If the alt_path != undefined. That will override the default Chrome paths for the provided source
    // Ex: If alt_path = "/home/analyst/Downloads/user1_chrome" then that will override the default Chrome paths
    const chrome = new Chrome(unfold, protocol, source);

    // Since `retrospect` is handling everything
    // We have to specify how `retrospect` should output our data
    const out: Output = {
        /** Directory will be created if it does not exist */
        name: "chrome_info",
        /** Directory will be created if it does not exist */
        directory: "./tmp",
        /** JSONL is the easiest format to upload to Timesketch */
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        /** Artemis also supports uploading to GCP, AZURE, and AWS */
        destination: OutputType.LOCAL
    };

    // Now timeline all supported artifacts
    chrome.retrospect(out);
}

main();
```

Now we can compile the code above to JavaScript using [esbuild](https://esbuild.github.io/) and then run with artemis!

- esbuild --bundle --outfile=main.js main.ts
- artemis -j main.js

You should get output at `./tmp/chrome_info`.


## Chromium Based Browsers

Chromium is a very popular open source browser. Many browsers are based on the Chromium source code such as:
- Chrome
- Edge
- Brave
- Comet
- Many more

Luckily all of these Chromium based browsers have the same artifact and database formats. If you encounter a new Chromium based browser, it is really easy to parse the data with artemis!

### Opera

Modern versions of [Opera](https://en.wikipedia.org/wiki/Opera_(web_browser)) are based on Chromium.  As of 2026-03-29, the artemis API does not expose a Opera API class to extract data.

However, we can still extract data by leveraging the Chromium API class since Opera is based on Chromium.

The easiest way to parse Opera browser data is to initialize the Chromium API class by providing the path to the Opera profile.

```typescript
import { Chromium, extractAppCrash, Format, Output, OutputType, PlatformType } from "./artemis-api/mod";

function main() {
    const path = "C:\\Users\\user\\AppData\\Local\\Opera Path\\User Data"

    const protocol = AccessorProtocol.Host;
    const source = "host:"
    // The `path` variable overrides the default Chromium path
    const client = new Chromium(unfold, protocol, source, path);
    const out:Output = {
        name: "opera_script",
        directory: "./tmp",
        format: Format.JSONL,
        compress: false,
        endpoint_id: "",
        collection_id: 0,
        destination: OutputType.LOCAL
    };

    // Since Opera is based on Chromium. All Chromium artifacts should work!
    client.retrospect(out);
}

main();
```


## Disk Image Support

You can also leverage the artemis API to parse supported disk images.

```typescript
import { FireFox } from "./artemis-api/mod";
import { AccessorProtocol } from "./artemis-api/types/filesystem/accessor";

function main() {
    const protocol = AccessorProtocol.Raw;
    const source = "/home/dev/Downloads/max/ewf1";
    const client = new FireFox(true, protocol, source);

    console.log(JSON.stringify(client.history()));
}

main();
```

Example output:

```json
[
    {
        "moz_places_id": 96,
        "url": "https://www.nytimes.com/2018/03/30/sports/final-four-ncaa-maguire-university.html",
        "title": "The University Is Fake. The Laughs Are Real. - The New York Times",
        "rev_host": "moc.semityn.www.",
        "visit_count": 1,
        "hidden": 0,
        "typed": 0,
        "frequency": 98,
        "last_visit_date": "2018-04-02T19:04:39.691Z",
        "guid": "a06MPMkMZL6j",
        "foreign_count": 0,
        "url_hash": 47358213113411,
        "description": "Maguire University has attended every Final Four weekend since 1963. That’s pretty good for a school that doesn’t exist.",
        "preview_image_url": "https://static01.nyt.com/images/2018/03/31/sports/31maguire-web2/31maguire-web2-facebookJumbo.jpg",
        "prefix": "",
        "host": "",
        "unfold": {
            "authority": "www.nytimes.com",
            "username": "",
            "password": "",
            "host": "www.nytimes.com",
            "domain": "www.nytimes.com",
            "port": null,
            "path": "/2018/03/30/sports/final-four-ncaa-maguire-university.html",
            "segments": [
                "2018",
                "03",
                "30",
                "sports",
                "final-four-ncaa-maguire-university.html"
            ],
            "query": "",
            "query_pairs": [],
            "fragment": "",
            "scheme": "https",
            "url": "https://www.nytimes.com/2018/03/30/sports/final-four-ncaa-maguire-university.html",
            "last_segment": "final-four-ncaa-maguire-university.html"
        },
        "evidence": "raw:/home/dev/Downloads/max/ewf1!Partition0:Users\\maxpowers\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\dbwuvf2f.default\\places.sqlite",
        "message": "https://www.nytimes.com/2018/03/30/sports/final-four-ncaa-maguire-university.html",
        "datetime": "2018-04-02T19:04:39.691Z",
        "timestamp_desc": "URL Visited",
        "artifact": "URL History",
        "data_type": "application:firefox:history:entry",
        "version": "59.0.2"
    },
    {
        "moz_places_id": 97,
        "url": "https://www.theguardian.com/lifeandstyle/2018/apr/07/barbara-ehrenreich-natural-causes-book-old-enough-to-die",
        "title": "When do you know you're old enough to die? Barbara Ehrenreich has some answers | Life and style | The Guardian",
        "rev_host": "moc.naidraugeht.www.",
        "visit_count": 1,
        "hidden": 0,
        "typed": 0,
        "frequency": 100,
        "last_visit_date": "2018-04-19T14:20:53.981Z",
        "guid": "JInbyDZeUEEv",
        "foreign_count": 0,
        "url_hash": 47358796907309,
        "description": "With her latest book, Natural Causes, Barbara Ehrenreich notes that there’s an age at which death no longer requires much explanation",
        "preview_image_url": "https://i.guim.co.uk/img/media/9d168ac760780797dcbbb0961000eb7693ffc7ab/0_2217_4451_2670/master/4451.jpg?w=1200&h=630&q=55&auto=format&usm=12&fit=crop&crop=faces%2Centropy&bm=normal&ba=bottom%2Cleft&blend64=aHR0cHM6Ly91cGxvYWRzLmd1aW0uY28udWsvMjAxOC8wMS8zMS9mYWNlYm9va19kZWZhdWx0LnBuZw&s=ba65cdfbb980400fe30a15196e0cf7df",
        "prefix": "",
        "host": "",
        "unfold": {
            "authority": "www.theguardian.com",
            "username": "",
            "password": "",
            "host": "www.theguardian.com",
            "domain": "www.theguardian.com",
            "port": null,
            "path": "/lifeandstyle/2018/apr/07/barbara-ehrenreich-natural-causes-book-old-enough-to-die",
            "segments": [
                "lifeandstyle",
                "2018",
                "apr",
                "07",
                "barbara-ehrenreich-natural-causes-book-old-enough-to-die"
            ],
            "query": "",
            "query_pairs": [],
            "fragment": "",
            "scheme": "https",
            "url": "https://www.theguardian.com/lifeandstyle/2018/apr/07/barbara-ehrenreich-natural-causes-book-old-enough-to-die",
            "last_segment": "barbara-ehrenreich-natural-causes-book-old-enough-to-die"
        },
        "evidence": "raw:/home/dev/Downloads/max/ewf1!Partition0:Users\\maxpowers\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\dbwuvf2f.default\\places.sqlite",
        "message": "https://www.theguardian.com/lifeandstyle/2018/apr/07/barbara-ehrenreich-natural-causes-book-old-enough-to-die",
        "datetime": "2018-04-19T14:20:53.981Z",
        "timestamp_desc": "URL Visited",
        "artifact": "URL History",
        "data_type": "application:firefox:history:entry",
        "version": "59.0.2"
    },
    {
        "moz_places_id": 98,
        "url": "https://www.theverge.com/2018/4/12/17226536/how-to-quit-facebook-tips-from-the-year-with-no-internet-guy",
        "title": "Facebook-quitting advice from a professional internet quitter - The Verge",
        "rev_host": "moc.egreveht.www.",
        "visit_count": 1,
        "hidden": 0,
        "typed": 0,
        "frequency": 100,
        "last_visit_date": "2018-04-19T14:22:13.606Z",
        "guid": "UGz_0tds8pmB",
        "foreign_count": 0,
        "url_hash": 47356692983607,
        "description": "Dealing with boredom, loneliness, and other rational fears.",
        "preview_image_url": "https://cdn.vox-cdn.com/thumbor/YqpqQS-9H9Nv2h5Tg52oELsrWQU=/0x146:2040x1214/fit-in/1200x630/cdn.vox-cdn.com/uploads/chorus_asset/file/10454951/mdoying_180118_2249_facebook_0735stills_like.jpg",
        "prefix": "",
        "host": "",
        "unfold": {
            "authority": "www.theverge.com",
            "username": "",
            "password": "",
            "host": "www.theverge.com",
            "domain": "www.theverge.com",
            "port": null,
            "path": "/2018/4/12/17226536/how-to-quit-facebook-tips-from-the-year-with-no-internet-guy",
            "segments": [
                "2018",
                "4",
                "12",
                "17226536",
                "how-to-quit-facebook-tips-from-the-year-with-no-internet-guy"
            ],
            "query": "",
            "query_pairs": [],
            "fragment": "",
            "scheme": "https",
            "url": "https://www.theverge.com/2018/4/12/17226536/how-to-quit-facebook-tips-from-the-year-with-no-internet-guy",
            "last_segment": "how-to-quit-facebook-tips-from-the-year-with-no-internet-guy"
        },
        "evidence": "raw:/home/dev/Downloads/max/ewf1!Partition0:Users\\maxpowers\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\dbwuvf2f.default\\places.sqlite",
        "message": "https://www.theverge.com/2018/4/12/17226536/how-to-quit-facebook-tips-from-the-year-with-no-internet-guy",
        "datetime": "2018-04-19T14:22:13.606Z",
        "timestamp_desc": "URL Visited",
        "artifact": "URL History",
        "data_type": "application:firefox:history:entry",
        "version": "59.0.2"
    },
    {
        "moz_places_id": 99,
        "url": "https://www.google.com/search?q=keepass+download&ie=utf-8&oe=utf-8&client=firefox-b-1-ab",
        "title": "keepass download - Google Search",
        "rev_host": "moc.elgoog.www.",
        "visit_count": 1,
        "hidden": 0,
        "typed": 1,
        "frequency": 2000,
        "last_visit_date": "2018-04-26T16:29:11.282Z",
        "guid": "nSiKWm4_Cnw_",
        "foreign_count": 0,
        "url_hash": 47357428125117,
        "description": "",
        "preview_image_url": "",
        "prefix": "",
        "host": "",
        "unfold": {
            "authority": "www.google.com",
            "username": "",
            "password": "",
            "host": "www.google.com",
            "domain": "www.google.com",
            "port": null,
            "path": "/search",
            "segments": [
                "search"
            ],
            "query": "q=keepass+download&ie=utf-8&oe=utf-8&client=firefox-b-1-ab",
            "query_pairs": [
                "q=keepass download",
                "ie=utf-8",
                "oe=utf-8",
                "client=firefox-b-1-ab"
            ],
            "fragment": "",
            "scheme": "https",
            "url": "https://www.google.com/search?q=keepass+download&ie=utf-8&oe=utf-8&client=firefox-b-1-ab",
            "last_segment": "search",
            "search_query": "keepass download",
            "input_encoding": "utf-8",
            "oe": "utf-8",
            "client": "firefox-b-1-ab"
        },
        "evidence": "raw:/home/dev/Downloads/max/ewf1!Partition0:Users\\maxpowers\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\dbwuvf2f.default\\places.sqlite",
        "message": "https://www.google.com/search?q=keepass+download&ie=utf-8&oe=utf-8&client=firefox-b-1-ab",
        "datetime": "2018-04-26T16:29:11.282Z",
        "timestamp_desc": "URL Visited",
        "artifact": "URL History",
        "data_type": "application:firefox:history:entry",
        "version": "59.0.2"
    },
    {
        "moz_places_id": 100,
        "url": "https://keepass.info/download.html",
        "title": "Downloads - KeePass",
        "rev_host": "ofni.ssapeek.",
        "visit_count": 1,
        "hidden": 0,
        "typed": 0,
        "frequency": 100,
        "last_visit_date": "2018-04-26T16:29:13.954Z",
        "guid": "ALIjUoElcbxV",
        "foreign_count": 0,
        "url_hash": 47359469956163,
        "description": "",
        "preview_image_url": "",
        "prefix": "",
        "host": "",
        "unfold": {
            "authority": "keepass.info",
            "username": "",
            "password": "",
            "host": "keepass.info",
            "domain": "keepass.info",
            "port": null,
            "path": "/download.html",
            "segments": [
                "download.html"
            ],
            "query": "",
            "query_pairs": [],
            "fragment": "",
            "scheme": "https",
            "url": "https://keepass.info/download.html",
            "last_segment": "download.html"
        },
        "evidence": "raw:/home/dev/Downloads/max/ewf1!Partition0:Users\\maxpowers\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\dbwuvf2f.default\\places.sqlite",
        "message": "https://keepass.info/download.html",
        "datetime": "2018-04-26T16:29:13.954Z",
        "timestamp_desc": "URL Visited",
        "artifact": "URL History",
        "data_type": "application:firefox:history:entry",
        "version": "59.0.2"
    }
]
```