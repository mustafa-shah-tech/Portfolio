---
title: Designing browser-only developer tools
description: Keep small text utilities local, expose transformation errors, and leave the rest of the site usable without JavaScript.
date: 2026-12-06
category: Web development
tags: [TypeScript, Static sites, Progressive enhancement]
project:
  label: Try the DevToolbox demonstration
  path: projects/devtoolbox/#project-demo
---
A static page can host an interactive text tool without a backend. The browser already has the user's input. If the operation needs no external data, it can also produce the result without a network request.

## Keep the input and output separate

Use a labeled input and put the result in a second field or read-only output. If the transformation rejects the input, preserve what the user typed and explain what needs to change. Keep samples synthetic so visitors can test the tool without pasting their own data first.

## Enhance the form after the script starts

Show the project description and examples as regular HTML. Enable the working form only after event handlers are attached. If JavaScript fails, the page still explains the tool and points to its source. Native controls provide keyboard access and preserve expected behaviors such as Enter to submit.

## Give feedback at the right level

Announce a short success or error message in a status region. Let the user navigate to the output to review it. Avoid announcing a long transformed document every time the user types.

## Verify the local behavior

Open the browser’s Network panel before running the operation and check that no request sends the text. Check Local Storage, IndexedDB and any other storage the app uses to see whether the input persists. Test invalid input, Unicode text, and the empty string. These cases help distinguish the browser's behavior from assumptions about the data.

## A practical transformation boundary

For a simple JSON validator, keep parsing separate from rendering:

```ts
function validateJson(input: string): boolean {
  try {
    JSON.parse(input);
    return true;
  } catch {
    return false;
  }
}
```

This checks syntax only, not a schema or whether numeric values can be represented exactly. A formatter that must preserve numeric tokens or duplicate keys needs a different approach from parsing and reserializing JSON. Render user-provided text using `textContent` rather than inserting it as HTML.

Local processing is not a blanket privacy guarantee: analytics, third-party scripts, extensions and persistent storage can change the privacy boundary. Inspect network requests and storage, test keyboard operation, and confirm that an invalid submission leaves the original input intact.
