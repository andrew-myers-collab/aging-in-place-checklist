> **This checklist is a general safety aid. It is not medical advice and does not replace a visit by a health professional, a licensed contractor, or your fire department. If you have fallen or feel unsafe, tell your doctor.**

# aging-in-place-checklist

[![ci](https://github.com/andrew-myers-collab/aging-in-place-checklist/actions/workflows/ci.yml/badge.svg)](https://github.com/andrew-myers-collab/aging-in-place-checklist/actions/workflows/ci.yml)

Many older adults want to stay in their own home. Small hazards such as loose rugs, dark stairs, or a missing smoke alarm are easy to miss and cheap to fix. This page walks through the home room by room with Yes, No, Not sure, or N/A answers and prints a short, ordered action list. It is one HTML page, one data file, and a small tested module. It has no dependencies.

## Quick start

Open `index.html` in a browser. It works from disk. Answer each item, then use **Print action list**, **Save answers**, or **Load answers**.

To run the tests and the demo (Node 22, no install step):

```
node --test
node demo.js
```

## Sample output

`node demo.js` reads `sample/answers.json` (a fictional household) and prints:

```
Action list from sample/answers.json (12 items)
1. [high | free] Living areas: Remove loose throw rugs or fix them down. (source: CDC STEADI Check for Safety)
2. [high | free] Whole home: Test each smoke alarm every month. (source: NFPA smoke alarm safety tips)
3. [high | professional] Bathroom: Ask a qualified installer to fit grab bars in the bathroom. Ask a qualified person. (source: CDC STEADI Check for Safety)
4. [high | professional] Stairs and halls: Ask a qualified contractor to fit rails on both sides of the stairs. Ask a qualified person. [Check this] (source: CDC STEADI Check for Safety)
5. [high | professional] Laundry and utility: Ask a licensed plumber to set the water heater to 120 F or lower. Ask a qualified person. [Check this] (source: CPSC water heater temperature guidance)
6. [medium | free] Entry and outside: Make the doormat flat and non-slip. (source: CDC STEADI Check for Safety)
7. [medium | free] Kitchen: Move daily items to between knee and shoulder height. (source: CDC STEADI Check for Safety)
8. [medium | free] Whole home: Keep a current medicine list and ask a pharmacist about a review. (source: CDC STEADI Check for Safety)
9. [medium | low-cost] Bathroom: Make the bathroom light brighter and easy to switch on. (source: CDC STEADI Check for Safety)
10. [medium | low-cost] Bedroom: Adjust the bed to a height that suits you. [Check this] (source: CDC STEADI Check for Safety)
11. [low | free] Entry and outside: Give a spare key to a trusted person. (source: National Institute on Aging, home safety pages)
12. [low | low-cost] Kitchen: Keep a fire extinguisher near an exit. (source: U.S. Fire Administration, home fire safety guidance)
Progress: entry 86%, living 86%, kitchen 100%, bathroom 71%, bedroom 67%, stairs 38%, laundry 20%, whole 18%, overall 59%
This checklist is a general safety aid. It is not medical advice and does not replace a visit by a health professional, a licensed contractor, or your fire department. If you have fallen or feel unsafe, tell your doctor.
```

The sample has 40 answered items (22 yes, 9 no, 3 not sure, 6 N/A). The other 24 items are unanswered.

## How the action list is built

- `LST001`: an item is listed when its answer is No or Not sure. Not sure shows as "Check this". Yes, N/A, and unanswered items are not listed.
- `LST002`: order by priority (high, medium, low), then effort (free, low-cost, professional), then room order, then item ID. The sort is stable.
- `LST003`: each row shows the room, the task, the fix text, an effort tag, and the source.
- `LST004`: a professional item shows "Ask a qualified person" and never a do-it-yourself step. Items about gas, wiring, or structure (grab bar anchoring, smoke alarm replacement, gas appliances, water heater, furnace, stair rails) are always professional. Their fix text says whom to ask.
- `PRG001`: room progress is `answered / (total - n/a)`, rounded to a whole percent. A room with no applicable items shows "n/a".
- `VAL001` to `VAL006`: tests check each item for a unique ID, a room in the fixed list, valid priority, effort, and topic, a question ending in `?`, a fix of 1 to 25 words, and a source. Two extra rules apply to the `task` text shown in the list: `VAL007` it is not empty, and `VAL008` a professional task starts with "Ask".
- `IMP001`: loading a file ignores unknown IDs and bad values and counts them. A file with a `schema` other than 1 is rejected with a message.

## Where the items come from

The items use the question-and-advice style of public home safety checklists. Each item names one of these sources.

| Source named in the data | Used for |
| --- | --- |
| CDC STEADI Check for Safety | Room-by-room fall items |
| National Institute on Aging, home safety pages | General home safety and emergency items |
| NFPA smoke alarm safety tips | Smoke alarm test and replace items |
| U.S. Fire Administration, home fire safety guidance | Cooking, heating, exits, and dryer items |
| CPSC carbon monoxide alarm guidance | Carbon monoxide and gas appliance items |
| CPSC water heater temperature guidance | Water heater (120 F or lower) item |

These source names were written from memory. I did not check them against the current pages. Before you share the checklist, confirm each item against the current page and correct the source name.

## How to run a visit (3 tips for a helper)

1. Walk each room with the person. Ask the question out loud, and look at the item together before you pick an answer.
2. Pick Not sure when you cannot tell. Do not guess. A "Check this" row is better than a wrong Yes.
3. Do the free fixes first, on the same visit. Ask a qualified person for the rest. Save the answers so the next yearly visit can start from them.

## Privacy

The page makes no network request and sends no data anywhere. The last answers stay in the browser on this device (the page works without that storage). The saved file holds only item IDs and answers. Its keys are `schema`, `saved`, and `answers`. It has no names, addresses, or health details.

## Design notes

- `data/items.json` is the source of truth for the items. `scripts/build-data.js` inlines it into `src/items.js`, so the page works from `file://` with no fetch. Run `node scripts/build-data.js` after you edit the data. Tests and CI run it with `--check` to confirm `src/items.js` is current.
- `src/checklist.js` is a UMD module: `module.exports` in Node and `window.Checklist` in the page. The functions are `loadItems`, `validateItems`, `actionList`, `progress`, `exportAnswers`, `importAnswers`, and `printHtml`.
- Each item has a `task` field (the question as an action, such as "Fit a grab bar...") in addition to the fields in the spec. The list shows it.
- "Print action list" builds the print page with `printHtml` in a hidden frame. The page also has a print stylesheet that keeps the notice.

## Limits

This is general advice, not an assessment. It does not score a person's risk, say that a home is safe, check code compliance, or claim to prevent falls. It gives no medical, medication, or diagnosis advice, and no instructions for wiring, gas, or structural work. It recommends no brands. No tool replaces a home visit by a trained professional.

All data is synthetic.

## License

MIT. See `LICENSE`.
