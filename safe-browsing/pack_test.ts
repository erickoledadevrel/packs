import {
  executeFormulaFromPackDef,
  newJsonFetchResponse,
  newMockExecutionContext,
} from "@superhuman/plugins-sdk/dist/development";
import {pack} from "./pack";
import * as chai from "chai";
import {assert} from "chai";
import {describe} from "mocha";
import {it} from "mocha";
import chaiAsPromised from "chai-as-promised";
import * as fs from "fs";
import * as path from "path";
chai.use(chaiAsPromised);
chai.should();

const credentialsPath = path.join(__dirname, ".coda-credentials.json");
const hasCredentials = fs.existsSync(credentialsPath);
const MalwareUrl = "https://testsafebrowsing.appspot.com/s/malware.html";

function mockSafeBrowsingContext() {
  let context = newMockExecutionContext();
  context.fetcher.fetch.callsFake(async (request) => {
    let payload = JSON.parse(String(request.body));
    let urls: string[] = payload.threatInfo.threatEntries.map((entry) => entry.url);
    let threatTypes: string[] = payload.threatInfo.threatTypes || [];
    let platforms: string[] = payload.threatInfo.platformTypes || [];
    let matches = [];
    if (
      urls.includes(MalwareUrl) &&
      threatTypes.includes("MALWARE") &&
      platforms.includes("ALL_PLATFORMS")
    ) {
      matches.push({
        threatType: "MALWARE",
        platformType: "ALL_PLATFORMS",
        threat: {url: MalwareUrl},
      });
    }
    return newJsonFetchResponse({matches});
  });
  return context;
}

describe("Examples", () => {
  for (let formula of pack.formulas) {
    if (formula.cacheTtlSecs == 0 || !formula.examples) continue;
    describe(formula.name, () => {
      for (let [i, example] of formula.examples.entries()) {
        it(`Example ${i}`, async () => {
          const result = hasCredentials
            ? await executeFormulaFromPackDef(pack, formula.name, example.params as any, undefined, undefined, {
              useRealFetcher: true,
              manifestPath: require.resolve("./pack"),
            })
            : await executeFormulaFromPackDef(
              pack,
              formula.name,
              example.params as any,
              mockSafeBrowsingContext(),
            );
          if (typeof example.result == "object") {
            assert.deepEqual(result, example.result);
          } else {
            assert.equal(result, example.result);
          }
        });
      }
    });
  }
});
