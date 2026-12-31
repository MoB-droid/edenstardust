# Editor map

Built by `build.py` on every build: do not edit by hand. Read this first, then open only the part you need.

- The parts are joined in this order into one page (`plan.html` on the site, the Seat Plan artifact as preview).
- Parts 01 to 09 are complete on their own (drawing the plan, flags, milestones, reading a PDF page).
- The rules are not in this repo: the page asks the server (`brain(op, …)` in `js/04-pdf-read.js`).
- Parts 10 to 20 (`*-main-*`) are pieces of the one `MAIN` function (the page's behaviour): they share its variables.

| # | Part | Lines | Holds | Functions |
|---|------|-------|-------|-----------|
| 1 | `head.html` | 4 | page title, fonts |  |
| 2 | `style.css` | 880 | all the editor styling |  |
| 3 | `body.html` | 81 | the page markup: plan frame, PROGRAM and ANALYSIS tables, buttons, dialogs |  |
| 4 | `js/01-layout-data.js` | 535 | EMBED (the empty start layout), team colours, marker scale, chairs, renderLayout (draws the plan) | teamColor, paintColor, scaleMarkers, lnote, xesc, f1, sideOf, chairsFor, fr, shellPoly, cropToShell, coreWhite, planRGB, cementBoxes, polyOf, corePoly, polyCtr, inPolyXY, nearOn, polyGap, roomNumbers, drawRooms, roomHi, mvTransform, fmAttrs, newDesk, newDeskNos, furnOf, addedFurn, offPlan, chairAt, syncNewDesks, deskSvg, paintPatches, furnSvg, rect, movable, renderLayout |
| 5 | `js/02-flags.js` | 116 | Red flags (set by the user 24 Nov 2026) | flagsKey, flagsShown, flagLines, drawFlags, ok, onDesk, cross, boxAt, hit, pickLayout, watchPlan |
| 6 | `js/03-milestones.js` | 233 | Milestones (set by the user 19 Nov 2026) | msCol, msDb, msLoaded, msShow, msForTabs, norm, generic, msLoad, msFromOutside, msToday, msSave, msGo, msAdd, msCopy, msDrop, msAsk, msEdit, fin, msDrag, mv, up, msNudge, msRender, START |
| 7 | `js/04-pdf-read.js` | 439 | Reading an uploaded PDF. This page only reads what is drawn (lines, curves, fills, text) and draws the plan | loadScript, loadPdf, pdfSegments, pdfInk, elRead, elArc, isInk, cementFill, cleanCtx, recCtx, pt, grow, curvePts, dimStrokes, add, near, rel, outDir, crossesMid, mark, pageDims, textNums, segSet, key, dropDims, planPicture, pageRaw, brain, readLayout |
| 8 | `js/05-busy.js` | 39 | Working indicator (the user 6 Dec 2026) | make, place, paint, busyLabel, busyWhile |
| 9 | `js/07-osh.js` | 45 | OSH = open space hidden (rules C2 23-25) | oshFromPage, oshFlags, seatRange, backfillOsh |
| 10 | `js/08-elements.js` | 30 | C3 element inventory (set by the user 25 Nov 2026) | elOfPage, backfillElements |
| 11 | `js/09-shell.js` | 180 | The building's shell and core, read from the plan picture, for placing team markers | buildingShell, backfillShell, clearOldSeating |
| 12 | `js/10-main-view.js` | 162 | MAIN starts here: zoom, fit, pan, row and desk highlight | MAIN, fitWidth, applyZoom, placeZoom, placeTop, fitTotals, fitSitTitle, alignTotalsTop, alignProgram, deskOfRow, rowOfDesk, hi, endPan |
| 13 | `js/11-main-edit-save.js` | 301 | drag a person, desk click, undo history, painting names and totals, save to the database, shading | dropDeskAt, deskClick, setOpen, keepHist, batch, pushStep, clone, cap, paint, paintEds, paintDeskNames, paintTeamNames, paintFlags, paintTotal, showErr, save, paintShade, shade, shadeTeam |
| 14 | `js/12-main-teams-markers.js` | 622 | teams: moving, added teams, seat types (single, OSH), flag answers, team markers and where they may stand | moveOf, ctr, needOf, addedIds, esc, personRow, syncAdded, deskGeom, liveDesks, refreshDesks, benchOf, pruneBenches, benchFill, isSingleDesk, rowSingle, isOshDesk, rowHidden, roomType, autoType, answerFlag, placeFlagTog, captureKinds, markerBase, leadBase, setLabels, resetMarker, placeOutside, fitView, readShell, paintFloor, paintOutlines, outerBox, cellAt, nearDesk, inCore, spacesOf, walkOut, shellSpot, spreadMarkers, svgBox, hitsBuilding, hitsBox, clearMarkers |
| 15 | `js/13-main-parked-relayout.js` | 456 | parked markers of unseated teams, relayout (redraws everything after a change), seat summary per type | loadInk, parkMarkers, infoCols, relayout, paintTyHi, renderSummary |
| 16 | `js/14-main-analysis.js` | 522 | ANALYSIS table (C3 element inventory), marker dragging, writing seats, moves and types to the database | anRows, anDraw, anRender, anPick, elPick, svgPt, furnPaintSel, furnRotIcon, furnUndo, furnLoad, furnRedrawAll, tableGap, withChairs, mates, pickMore, furnDelete, furnEdit, endFurn, mvSet, furnSave, furnTurn, saveMove, endDrag, saveGone, saveDeleted, placeConfirm, closeConfirm, writePseat, writePkind, writePinfo, writePtype, writeAssign, writeMove |
| 17 | `js/14z-main-add-furniture.js` | 184 | Add furniture: the library window, the pieces, where a new piece waits outside the plan | benchDesks, planDeskSize, pieceRects, standing, deskRects, crossing, boxIn, hitBy, freeSpot, saveFurn, addDesks, addPieces, libTable, libRound, libSofa, libItem, objRects, hullOf, parkSpot, libAdd, libClose, libOpen |
| 18 | `js/15-main-suggest.js` | 91 | Suggest: seats every team following the rules | brain, linkOf, suggest, suggest1 |
| 19 | `js/15z-main-people-links.js` | 118 | People links: the list on a person's row, asking the server who changes places, the note | plinkOf, writePlink, plinkSteps, setPlink, personName, personLink, pairTeams, pairDesk, pairSig, pairNote, pairsCheck, pairsAsk, pairsDone, plinkSync, plinkNames |
| 20 | `js/15za-main-status.js` | 81 | Status, Date and Return date (update 110, 31 Dec 2026, the user) | stIdx, stGet, stPut, stCols, stKeys, isoToday, msLabel, stAsk, awayOf, awayCheck, awayDone, awayRows, stDay, awaySay, awayNote, placed, writeStatus, markSheet |
| 21 | `js/16-main-export.js` | 219 | Download layout (PNG picture with header) and Download program (Excel / CSV) | closeExp, fileBase, offerFile, downloadFile, nextOption, logoData, inlineImages, planImage, lookKey, makeThumb, rrect, makeLayoutPicture, programRows, makeProgramCsv, makeProgramXlsx, deliverMany |
| 22 | `js/17-main-title-upload.js` | 109 | layout title, Upload layout, Delete program, CSV and Excel file loading | paintTitle, saveTitle, layNote, upLayout, wipeProgram, parseCSV, loadXLSX |
| 23 | `js/18-main-program-read.js` | 372 | reading a program table (columns, types), Upload program, HR seating files (rules D4), messy-table message | isNum, kindOf, mapColumns, normType, readSheets, filled, sheetText, aiPrompt, aiRead, columnRead, hrCell, hrType, hrHeader, hrRead, progNote, setLink, addProgram, isMessy, showMessy, brainProgram, readProgram, upProgram |
| 24 | `js/19-main-sheet.js` | 658 | Google Sheet as the program (Link sheet, Update), sheet tabs = milestones | paintSheet, onSite, googleReady, googleToken, gfetch, sheetTables, sheetError, saveSheetMeta, syncProgram, programTabs, loadTabs, updateFromSheet, pickSheet, closeSheetMenu, sheetsCall, progWhy, seatList, saveProg, makeProg, edenFloor, msData, edenTab, edenTabs, writeEden, pushToProg, edenType, edenRead, refreshProg, autoProg, paintProgBtn, loadEdenState, connectNow, connectEden, offerConnect, busy, fsKeys, fillFree, freeRows, freeToTeam, hbarSync |
| 25 | `js/19y-main-nova.js` | 159 | Nova |  |
| 26 | `js/19z-main-ai.js` | 716 | AI commands (update 57, 22 Dec 2026) |  |
| 27 | `js/19za-main-chat.js` | 187 | Chat bar (Nova): the box under Generate, its files, microphone and model picker, running what Claude asks for |  |
| 28 | `js/19zb-main-page.js` | 170 | What the chat bar does instead of the other buttons: files, sending, sharing, scenarios, plans, view, each big step after a Confirm |  |
| 29 | `js/19zc-main-careers.js` | 126 | Careers page link: the button, its box, and the scenario with a seat for every open job |  |
| 30 | `js/20-main-downloads-drop.js` | 392 | download destinations (device / Google Drive), drag and drop of files, MAIN ends, START() | destOf, onDrive, paintDest, saveDest, tapToShare, sendNow, pickFolder, lastFolder, lsSrc, srcDrive, paintSrc, saveSrc, pickFromDrive, dropKind, hasFiles, dropMark, clearDrop, saveAdded |
