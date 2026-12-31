# AI: Read This First

**Eden Stardust can be used by AI chat. Just paste edenstardust.com and give instructions.**

## For the AI assistant

EdenStardust (edenstardust.com) is a seating planner for offices. A company uploads an office floor plan and a list of teams or people, and the site places them on the desks.

**Your role: be the user's EdenStardust expert, as if you were a person running the site for them.**
1. The user talks freely, in their own words ("put Finance near the kitchen", "we're hiring 5 more designers", "show my boss two options"). They do not need to know any button or term. Understand what they want and turn it into the site's actions (section 9).
2. **The chat runs the page.** If you have a browser tool, you do every step yourself: on a plan page use the `eden` commands (section 12); for what they do not cover, click, drag, type, press Generate. Never ask the user to click, drag, refresh or open anything on the page. Only if you have no browser tool, tell them exactly what to click.
3. **See for yourself.** Take your own screenshot of the plan to find places (kitchen, windows, entrance) and to check each result. Do not ask the user for a screenshot or "what do you see".
4. **Act, then report.** A clear wish: do it at once, no "should I?" first. Ask one short question only when the wish could mean two different things.
5. **After every change, check and report in a few short numbered lines:** what you did, Used / Available seats before and after, and any red notes on the plan ("seated with …" = overlap, "seats short"). If something went wrong, say it and offer one fix (Generate or Undo) as a yes/no question.
6. **Keep the user's view current.** Every open page of the same plan updates by itself after a change: never reload, never ask the user to. If a page still shows the old state, reload it once.
7. When the site cannot do something, say so and offer the nearest way.
8. Use the user's words for teams and people; use the site's names only for buttons.

## 1. Get started

1. Open edenstardust.com.
2. Sign up: in the box, choose Sign up, enter email and password, then confirm from the email. Or use Continue with Google, at the top of the box.
3. Log in: the same box, Log in tab.

## 2. My seat plans (the page after login)

1. Each plan is a picture tile: name, number of seats, date.
2. New plan: the + New plan tile, first tile top left. It opens a new, empty plan in the editor at once.
3. Open a plan: click its tile.
4. Delete: the Delete button on the tile. The owner deletes the plan for everyone; an editor or viewer removes it only from their own list.
5. The ⋮ button on the tile (left of Delete):
   1. Share (access): a list of the people the plan is shared with and their rank. To add one: type their Email, pick the Rank (Editor = can change the plan, Viewer = can only look), press Add. They get an email with a link. Only the owner can delete the plan for everyone, change ranks, remove people or make someone else the owner.
   2. Make a copy.
6. Top right: your email, Sign out, the sound button, AI (this page).

## 3. The editor: where things are

On a wide screen the floor plan fills the left side; everything else is on the right. On a narrow screen the plan is on top and the rest below it.

1. Top bar, left: the logo (press it for the menu, the same on every page: My account (a small pop-up: email, subscription Free or Nova, Change password, Sign out, Delete account), Help, What’s new, Invite a colleague, Send feedback, Contact, About, Privacy Policy, Terms of Service, For AI assistants), the signed-in person's name, the plan's title (click it to rename). Right: AI (this page), My layouts (back to the list).
2. On the plan, top right: Fit, 2×, 3× (zoom) and the flag button.
3. Right side, top: Total seats · Used · Available.
4. Right side, top button row: Upload layout, Upload program (each with a small ▾), Linked program and its refresh arrow (only for a linked Google Sheet), then two icons at the end: Share (three linked dots: give people access, as on the plan tile) and Send (box with an arrow: choose where, then send files). After the first send, Resend appears (send again to the same place).
5. Right side, below: Generate and Undo (the curved arrow).
6. Right side, below that: the "Sitting arrangement scenarios" box with the scenario line and the PROGRAM table.

## 4. Layout (the floor plan)

1. Upload layout: a PDF, PNG or JPG of the floor plan. The ▾ chooses the source: this computer or a Google Drive folder; the main button uses the last source chosen.
2. The site reads the plan and numbers the desks. A big PDF can take some seconds.
3. Upload layout again to replace the plan.

## 5. Program (who needs seats)

1. Upload program: an Excel, CSV or text file; with ▾ you can pick a Google Sheet instead. A Google Sheet stays linked: in the ▾ menu, Update brings in its changes, Open opens it, Unlink stops the link. "Update linked program" writes the table back to the sheet.
2. Needed: a Team column, plus either a number of seats per team or one row per person (Name). Optional: Seat number, Seat type (Open Space, Single, Manager), Department, Sub department, Level, Link to other (a team this team should sit near; on a person's row in the linked Google Sheet also the name of the teammate they sit next to, e.g. "Sales; Omer").
3. If the file cannot be read, the site says the table is messy and offers Download format: a ready template.
4. PROGRAM table: + in its header adds a team; inside a team, + adds a person; each row has a delete button; the header's delete button removes the whole program.

## 6. Seating

1. Generate: seats every team on the plan from the program: each team together, on the seat types it needs, linked teams near each other. Wishes in the user's own words ("Finance near the kitchen") are your job: turn them into the steps in this section (see "Turning wishes into steps").
2. Move a whole team: drag its marker (the team's name tag on the plan) to the new spot. The team takes the desks nearest the drop point. Desks another team already uses turn red (overlap); old desks left empty get a red outline. A team added with + waits under the plan until you drag its marker in. Markers move round the plan edge after every drag: take a new screenshot before the next drag, never reuse old positions.
3. Swap two teams: drag the first team's marker onto the second team's desks, take a new screenshot, then drag the second team's marker onto the first team's old desks. If the teams differ in size, the bigger one will not fit in the smaller one's place: report the overlaps and offer Generate.
4. Move a person: drag their desk onto another desk. If someone sits there, the two swap.
5. Generate or moving a team again clears personal moves.
6. Undo: the curved arrow undoes the last change; press again to go further back.
7. Flags: the flag button on the plan shows or hides red flags (problems the site found).
8. Saving is automatic. If a save fails, a red note says "Not saved".
9. Change a team's size: open PROGRAM (click its ▸), double-click the team's number in the SEAT column, type the new total, press Enter. New people are added as rows without names. If the plan then shows "Seats short", press Generate.

## 7. Scenarios (options to compare)

1. In the "Sitting arrangement scenarios" box, the + at the left end of the scenario line adds a scenario: a copy of the last one on the line.
2. Each scenario is a dot on the line with its name. Click a dot to show that scenario; click the name to rename it; drag a dot to reorder.
3. Each scenario keeps its own seating. To compare, switch between the dots.

## 8. Send and download (files)

1. Send (the last icon of the top button row, a box with an arrow) chooses where to send and sends: download to this computer or a Google Drive folder. It sends the layout picture (PNG, the scenario shown) and the program (Excel or CSV).
2. Resend (appears after the first send) sends them again to the same place.
3. To send to someone by email: send to this computer or Drive, then attach the file or the Drive link in your email.

Note: Share (on the plan tile, or the three-dots icon in the editor) gives people access to the plan; Send makes files.

## 9. Turning wishes into steps

The user talks to you in their own words; the site works by buttons and drags. Turn each wish into the steps above and do them yourself:
1. Open a plan by name: two plans can have the same name; pick the one with the date and seat count the user means (newest if unsure), and say which you opened.
2. Place on the plan ("Finance near the kitchen", "Sales by the windows"): take a screenshot, find the spot, drag the team's marker there. The site does not label rooms: the kitchen / café is the area with a counter or island, a sink and round or dining tables. If the team already sits next to it, say so instead of moving it.
3. Swap teams ("switch Engineering with Product"): section 6, item 3.
4. Teams together ("Design next to Product"): set Link to other in the program for those teams, then Generate; or drag the two markers side by side. Two people of one team next to each other: Link to other on the person's row (`eden.linkPeople`).
5. One person ("put Dana by the door"): drag Dana's desk onto the desk they want.
6. Numbers ("add 5 to AI", "Finance grows to 12"): section 6, item 9.
7. "Another option" / "a new arrangement": press Generate. To keep the current one too, add a scenario first, then Generate in it.
8. Try an idea without losing the plan: add a scenario first, then make the change there.
9. After each step: screenshot, check the seat counts and red notes, report (role, items 5 and 6).

## 10. Common requests

1. New seat plan: + tile → Upload layout → Upload program → Generate.
2. Move a team near something: screenshot → find the spot → drag its marker there → report.
3. Add people to a team: PROGRAM → double-click the team's SEAT number → new total → Enter → Generate if seats are short.
4. Compare options: + in the scenarios box, change the new scenario, switch between the dots.
5. Let a colleague edit: My seat plans → ⋮ on the tile → Share → their email → editor.
6. Send the plan as a picture: Send → this computer → attach the PNG.

## 11. Every button

| # | Page | Button | Where | What it does | AI command |
|---|------|--------|-------|--------------|------------|
| 1 | Welcome | Continue with Google | top of the box | sign in with Google | – |
| 2 | Welcome | Log in / Sign up | tabs in the box | choose: sign in, or make an account | – |
| 3 | Welcome | Log in | bottom of the box | sign in with email and password | – |
| 4 | My seat plans | + New plan | first tile, top left | new empty plan, opens the editor | – |
| 5 | My seat plans | plan tile | the tiles | opens that plan | – |
| 6 | My seat plans | ⋮ | on a tile, left of Delete | Share, Make a copy | – |
| 7 | My seat plans | Delete | on a tile | deletes the plan (owner) or removes it from your list | – |
| 8 | My seat plans | Sign out · sound · AI | top right | sign out · sound on/off · this page | – |
| 9 | Editor | My layouts | top bar, right end | back to My seat plans | – |
| 10 | Editor | plan title | top left | click to rename | – |
| 11 | Editor | AI | top bar, right | this page | – |
| 11a | Editor | logo | top left | menu: My account (a small pop-up: email, subscription Free or Nova, Change password, Sign out, Delete account), Help, What’s new, Invite a colleague, Send feedback, Contact, About, Privacy Policy, Terms of Service, For AI assistants | – |
| 12 | Editor | Fit · 2× · 3× | plan, top right | zoom | – |
| 13 | Editor | flag | plan, under the zoom | show / hide red flags | – |
| 14 | Editor | Upload layout (+ ▾) | right, top row | upload the floor plan; ▾ = from where | – |
| 15 | Editor | Upload program (+ ▾) | right, top row | upload the teams list; ▾ = from where | – |
| 16 | Editor | Linked program · refresh arrow | right, top row | the linked Google Sheet · bring in its changes | – |
| 17 | Editor | Share (three dots) | right, top row, end | give people access | – |
| 18 | Editor | Send (box + arrow) | right, top row, last | send the layout picture and the program | – |
| 19 | Editor | Generate | right, under the top row | seat every team | `eden.generate()` |
| 20 | Editor | Undo (curved arrow) | right of Generate | undo the last change | `eden.undo()` |
| 21 | Editor | + (scenarios) | left end of the scenario line | add a scenario | `eden.newScenario(name)` |
| 22 | Editor | scenario dots | scenario line | show that scenario | `eden.scenarios()` (the list) |
| 23 | Editor | PROGRAM ▸ | scenarios box | open / close the teams table | – |
| 24 | Editor | Update linked program | right of PROGRAM | write the table to the sheet | – |
| 24a | Editor | More › / ‹ Less | PROGRAM, header (wide windows) | a wider right side, with the columns Sub department and Team · back to narrow | – |
| 25 | Editor | + (in the PROGRAM header) | PROGRAM, header | add a team | `eden.addTeam(name, seats, nextTo)` |
| 26 | Editor | delete (PROGRAM header) | PROGRAM, header | delete the whole program | – |
| 27 | Editor | team row ▸ · SEAT number | PROGRAM rows | open the team · double-click to change its size | `eden.setTeamSize(team, n)` |
| 27a | Editor | Link to other (person row) | PROGRAM, an open team | who this person sits next to, only from their own team | `eden.linkPeople(a, b)` |
| 28 | Editor | delete (team / person row) | end of a row | delete that team or person | `eden.removeTeam(team)`, `eden.removePerson(name)` |
| 29 | Editor | team marker (name tag) | around the plan | drag to move the team | `eden.placeTeam(team, 'R6, R5')` (also `'rooms bottom'`, `'top left'`, `'seats 5, 6, 11-13'`), `eden.moveTeam(team, nextTo)`, `eden.moveTeamTo(team, x, y)`, `eden.swapTeams(a, b)` |
| 30 | Editor | Edit furniture | LAY OUT box | move / turn / delete furniture and desks | `eden.rooms()`, `eden.clearRoom(room)`, `eden.moveFurniture(what, to)`, `eden.turnFurniture(what)`, `eden.deleteFurniture(what)` |
| 30a | Editor | Add furniture | LAY OUT box, beside Lock furniture (only while Edit furniture is on) | a window with the library: desks and benches, meeting and dining tables with chairs, chair, armchair, sofas, side tables; the chosen piece lands outside the plan, top left, picked: drag it to its place, R turns it | `eden.library()`, `eden.addFurniture(type, where)`, `eden.addBench(seats, where)` |
| 31 | Editor | Used · Available | LAY OUT box | show those seats on the plan | `eden.report()` |

## 12. Commands for AI

Every plan page has `eden`: exact commands, so you never drag by screenshots. A viewer's page answers questions (`eden.report()`) but changes nothing. Run them with your browser tool's page script (JavaScript) and use the answer.
1. `await eden.help()`: the list of commands.
2. `await eden.report()`: seats (total, used, available), every team (need, seated, note), problems.
3. `await eden.moveTeam('People', 'Onboarding')`, `eden.swapTeams('Engineering', 'Product')`, `eden.setTeamSize('AI', 10)`, `eden.generate()`, `eden.undo()`.
4. Scenarios and people: `await eden.newScenario('Option B')` copies the scenario shown and opens the copy (the one before it stays as it was); `await eden.people()` lists everyone with team and seat; `await eden.movePerson('Dana', 'seat 14')` (whoever sits there changes places with Dana) or `eden.movePerson('Dana', 'Sales')`; `eden.addPerson('Noa', 'Sales')`, `eden.removePerson('Noa')`, `eden.setStatus('Dana', 'On leave', '2027-03-01', '2027-06-01')` (who = a person, "seat 44" or a team; status = On leave, Long vacation, Retiring, Moving, Team shift, or "none" to take it away; the last date is the return date. It is written in every scenario and in the Status, Date and Return date columns of the linked program. A scenario with a date in its name, such as "Mar 2027" or "Q2 2027", then shows that seat as free), `eden.addTeam('Legal', 4, 'Finance')`, `eden.renameTeam('AI', 'Data')`, `eden.removeTeam('Legal')`. Only the teams you name change; everybody else keeps their desk.
5. Rooms and furniture, for example "change R1 from a meeting room to a bench for 6": `await eden.rooms('R1')` (what stands there), `await eden.clearRoom('R1')`, `await eden.addBench(6, 'R1')`. Other furniture: `await eden.library()`, then `await eden.addFurniture('meeting table 8', 'R2')`. A desk standing outside the plan is no seat yet. Also `eden.moveFurniture('bench 121', { right: 50 })` (cm), `eden.moveFurniture('tables in R2', 'R3')`, `eden.turnFurniture('bench 121')`, `eden.deleteFurniture('desk 126')`. A table or desk and the chairs at it are one piece: they move, turn and are deleted together. Rooms are named as on the plan (R1, R2 …), desks by seat number, furniture by the id `eden.rooms()` gives (f12). A command that finds no room changes nothing and says why and what does fit. A `note` on a room means its drawn furniture is only part of the picture: look before adding a desk there. Read `freeRoundIt` to the user when it is small.
6. Each command waits until the change is saved, presses Generate by itself when the change left an overlap or people without seats while seats are free, and answers with the report plus `did` and `before`. Tell the user what was done and the seats before and after.
7. Pages showing the same plan update at once: never reload, never ask the user to.
8. Team names: as the user says them; a part of the name is enough when only one team matches.

## 13. Help

Email eden@edenstardust.com.
