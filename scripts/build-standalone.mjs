// The single-file build (dist/standalone), used for the artifact preview. See build-web.mjs.
process.argv[2] = "standalone";
await import("./build-web.mjs");
