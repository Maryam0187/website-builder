import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectContentUrls, imageAllowance, includedImageLimit } from "../src/lib/media-quota.js";

describe("media library limits", () => {
  it("uses the plan image allowance plus paid extras", () => {
    assert.equal(includedImageLimit("free"), 5);
    assert.equal(includedImageLimit("starter"), 10);
    assert.equal(includedImageLimit("custom"), 15);
    assert.equal(includedImageLimit("domain"), 20);
    assert.equal(includedImageLimit("pro"), 25);
    const free = imageAllowance({
      role: "owner",
      planId: "free",
      subscriptionStatus: "none",
      extraImages: 25,
    });
    assert.equal(free.included, 5);
    assert.equal(free.allowance, 30);
    const starter = imageAllowance({
      role: "owner",
      planId: "starter",
      subscriptionStatus: "active",
      extraImages: 0,
    });
    assert.equal(starter.allowance, 10);
    assert.equal(imageAllowance({ role: "admin" }).allowance, 10000);
  });

  it("collects image addresses from website content", () => {
    const urls = collectContentUrls({
      brand: { name: "Cafe" },
      pages: {
        home: { hero: { image: "https://pub.r2.dev/builderimage/sites/1/profile/a.jpg" } },
        gallery: { images: ["/uploads/sites/1/images/b.png", "not a url"] },
      },
    });
    assert.equal(urls.has("https://pub.r2.dev/builderimage/sites/1/profile/a.jpg"), true);
    assert.equal(urls.has("/uploads/sites/1/images/b.png"), true);
    assert.equal(urls.has("Cafe"), false);
    assert.equal(urls.has("not a url"), false);
  });
});
