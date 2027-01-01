// Reads real and damaged character files without a browser. Pictures are not decoded here.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

globalThis.Image = class {};
const js = await build({
  stdin: {
    contents: 'export { person } from "./ui/characters.js"; export { Group } from "./ui/three.module.min.js";',
    resolveDir: ".",
  },
  bundle: true,
  format: "esm",
  loader: { ".vrm": "binary" },
  write: false,
  logLevel: "error",
});
const { person, Group } = await import(
  "data:text/javascript;base64," + Buffer.from(js.outputFiles[0].contents).toString("base64")
);
const good = readFileSync("ui/cast/3.vrm");
// The same file with its description changed
function changed(edit) {
  const size = good.readUInt32LE(12),
    json = JSON.parse(good.subarray(20, 20 + size)),
    next = edit(json) ?? json,
    text = Buffer.from(JSON.stringify(next)),
    head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]),
    out = Buffer.concat([good.subarray(0, 20), head, good.subarray(20 + size)]);
  out.writeUInt32LE(head.length, 12);
  return new Uint8Array(out);
}
const desk = () => {
  const rig = new Group();
  rig.add(new Group());
  return rig;
};
const bone = (json, name) => json.extensions.VRM.humanoid.humanBones.find((b) => b.bone === name);

test("all four desk characters sit, stand and walk", () => {
  for (let n = 0; n < 4; n++) {
    const rig = desk(),
      who = person(n, rig);
    for (const up of [false, true]) {
      who.stand(up);
      who.move({ t: 1, active: true, walk: up, wave: 0.5, look: 0.1, nod: 0.1, tilt: 0 });
    }
    rig.updateWorldMatrix(true, true);
    rig.traverse((o) => assert(o.matrixWorld.elements.every(Number.isFinite)));
    who.remove();
    assert.equal(rig.children.length, 1);
  }
});

test("a damaged character file is refused and the desk is unchanged", () => {
  const skinned = (j) => j.nodes.find((d) => d.skin != null);
  const position = (j) => j.accessors[j.meshes[skinned(j).mesh].primitives[0].attributes.POSITION];
  const cases = {
    "not a character": new Uint8Array(100),
    "cut short": new Uint8Array(good.subarray(0, 5000)),
    "missing data": new Uint8Array(good.subarray(0, good.length / 2)),
    "no contents": changed(() => null ?? {}),
    "a list": changed(() => []),
    "huge count": changed((j) => void (position(j).count = 1e9)),
    "huge empty count": changed((j) => void Object.assign(position(j), { count: 1e9, bufferView: undefined })),
    "negative count": changed((j) => void (position(j).count = -5)),
    "unknown type": changed((j) => void (position(j).componentType = 1)),
    "wrong shape": changed((j) => void (position(j).type = "VEC2")),
    "start past the end": changed((j) => void (position(j).byteOffset = 1e8)),
    "negative start": changed((j) => void (position(j).byteOffset = -40)),
    "missing view": changed((j) => void (position(j).bufferView = 9999)),
    "zero stride": changed((j) => void (j.bufferViews[position(j).bufferView].byteStride = 1)),
    "bad sparse part": changed((j) => void (position(j).sparse = { count: 9, indices: { bufferView: 0, componentType: 5125 }, values: { bufferView: 0 } })),
    "a loop": changed((j) => void (j.nodes[bone(j, "head").node].children = [bone(j, "hips").node])),
    "a bone of itself": changed((j) => void (j.nodes[0].children = [0])),
    "missing child": changed((j) => void (j.nodes[0].children = [99999])),
    "no scene": changed((j) => void (j.scenes = [])),
    "missing head": changed((j) => void (bone(j, "head").bone = "tail")),
    "bone outside the file": changed((j) => void (bone(j, "head").node = 99999)),
    "missing skin": changed((j) => void (skinned(j).skin = 99)),
    "missing mesh": changed((j) => void (skinned(j).mesh = 99)),
    "missing material": changed((j) => void (j.meshes[skinned(j).mesh].primitives[0].material = 99)),
    "missing texture": changed((j) => void (j.textures = [])),
    "not a picture": changed((j) => void j.images.forEach((x) => (x.mimeType = "image/svg+xml"))),
    "picture elsewhere": changed((j) => void j.images.forEach((x) => delete x.bufferView)),
    "short joint list": changed((j) => void j.skins.forEach((s) => (s.joints = s.joints.slice(0, 2)))),
    "flat arms": changed((j) => void (j.nodes[bone(j, "leftHand").node].translation = [0, 0, 0])),
    "endless size": changed((j) => void (j.nodes[bone(j, "hips").node].translation = [0, 1e300, 0])),
    compressed: changed((j) => void (j.extensionsRequired = ["KHR_draco_mesh_compression"])),
  };
  for (const [name, bytes] of Object.entries(cases)) {
    const rig = desk();
    assert.throws(
      () => person(0, rig, bytes),
      (e) => /^(This character|This is not a VRM)/.test(e.message) || assert.fail(name + ": " + e.message),
      name,
    );
    assert.equal(rig.children.length, 1, name);
  }
});
