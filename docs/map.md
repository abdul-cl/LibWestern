# How the map behaves

Notes on the map page for anyone working on it. The [README](../README.md) has the overview.

## On a desktop

A study building is coloured by seat chance, and the rest of campus is plain. Every floor has the colour of its own chance all the way round, and the roof has that of the top floor. So the roof may differ from the label, which gives the chance on the best open floor. A floor that is only for other students is a dark shade of its building's colour, and a closed one is grey. With such a floor on top, the roof has the colour of the next one down. A dark gap separates each floor from the one below, the top edge of every floor and roof is light, and a slab taller than a storey has faint lines where its storeys would be. These lines never get thinner than a pixel or two. The gap takes more of a floor that is only a few pixels tall, so that thin floors still show from far away, and one smaller than that gets a single soft line ([`facade.ts`](../components/map/facade.ts)). While a building with several floors is open they move apart, and the top one's roof shows its own colour too. When another time is picked, the colours turn to that time.

Buildings are as tall as their main roofs really are ([`data/heights.json`](../data/heights.json)). The floors of a study building share its height and are all drawn above the ground, also the ones that are below it, so Taylor, with its low book stacks, is drawn taller than it is.

Pointing at a building or its label shows its full name and nothing more. A click opens it: its floors move apart and a popup has the rest. The popup closes shortly after the pointer leaves both it and the building, or at once with its button, Esc or a click on empty map. It only closes because the pointer moved away, not because the map or the popup moved from under it, and it stays while the keyboard is in use in it ([`useLeaveToClose.ts`](../components/popup/useLeaveToClose.ts)).

The popup opens to the left or right of its building, whichever side has more room, clear of all its floors, and follows it as the map moves ([`lib/map/popup.ts`](../lib/map/popup.ts)). A window too narrow for that has it above or below instead, and if there is little room there either, a click also brings the building lower on the screen. A section that opens past the popup's edge scrolls into view. If the building goes out of view, the popup waits at the edge of the map. Scrolling or dragging inside the popup never moves the map.

Below the hours and the seat chance, the popup lists the floors (if there are several) with the chance on each. Then come sections that open and close: Study rooms (at the three libraries that have them), Best time today (or the day you're looking at), Try instead, Good to know and What this is based on. Choosing a place under Try instead takes the map there and opens it. Choosing a floor opens its plan ([below](#a-floor-up-close)), and a building that is all on one floor has a line with that floor's name for it.

Dragging moves the map, dragging with the right button turns it, and the wheel zooms toward the pointer. Reset view goes back to the opening view. Labels and edge pointers are buttons, so the keyboard reaches them. A popup opened from the keyboard takes the focus and gives it back when it closes.

## On a tablet

A touch screen too large for the phone layout gets the desktop one with a few changes. A tap opens a building's popup with every section closed. Where the screen is too narrow for the popup beside the building, the tap brings the building low first, and the popup opens above it. It stays open until it is closed. One finger moves the map and two fingers zoom it. The map can't be turned, so a pinch never tilts it by accident.

## On a phone

The phone layout is for windows up to 700 px wide, and for touch screens up to 500 px high, which is a phone turned sideways. In place of the popup, a sheet over the map rests at one of three heights and starts at the middle one. When the phone is sideways, the sheet is a column beside the map.

The sheet lists buildings with the best seat chance first (of equal ones, the emptier), then those without an estimate, then closed ones. Search matches the start of any word in a building's names, its spots' names and a few nicknames, so "dbw" finds Weldon. It ignores capitals and accents. Starting a search raises the sheet to full height, clear of the keyboard.

Choosing a building in the list or on the map shows its details in the sheet, and moves the map so that the building is in the part still in view. The phone's Back button returns to the list. In browsers that have `CloseWatcher`, Back also lowers a sheet that was raised for a search.

Phones draw the map at a lower resolution to save battery.

## A floor up close

Every floor has a plan with a heat map on it: the chance of a free seat within a few steps of each spot. A floor opens from the list of floors, or with a click on it in the open building.

The floor slides out of its building and comes to rest over the campus, which goes dark, while the camera moves to look down on it. Its walls and furniture stand up, and then the colours come on. They stop at walls and come through doors. A panel on the left, or the sheet on a phone, has the floor's own chance, the building's other floors, what the colours mean, the parts of the floor with the best chance first, and the study rooms. A room that can be booked is a block on the plan: green if it is free, orange if it is free within the hour, red if it is booked for longer, and grey while the library is closed. Its line in the list says until when and has a Book now link to the libraries' booking page.

Pointing at a part of the floor or a room lights it up, both on the plan and in the list, and a click or tap keeps it lit. The plan can be dragged, turned and zoomed like the map, and Reset view goes back to how it opened. In a large building with a few seats in one corner it opens on that corner. When another time is picked, the colours turn to that time. While the building is closed, the plan shows where the seats are but has no colours. If only part of a floor is closed, also because an event has it, that part has no colour, and the list says when it opens.

The arrow at the top leads back to the building, with the map as it was. So do Esc, a click beside the floor and, on a phone, the Back button.

A label on the plan shows how good the chance is there, and its name where there is room for it. Labels don't cover each other, and the less important ones go first, as on the map ([`lib/floors/tags.ts`](../lib/floors/tags.ts)).

The plans are in [`data/floors`](../data/floors), one file or folder for each building, and are fetched when somebody opens it. They are in metres, square to the building's main walls, and each lists what it was drawn from. A test checks them against the campus map and the catalogue: a floor has to lie inside its building, have about as many seats as [`data/spots.ts`](../data/spots.ts) says, and have every room that can be booked.

## Places kept for some students

Some rooms are only for one program, or for graduate or undergraduate students. The Your program chip in the top bar, which on phones is beside the search, says which of them are for you. It takes any number of programs, and is kept in a cookie so that All spots knows it too.

Until then such a place has a lock and "Only for Law students" where its chance would be, and a That's me button that picks that program. It doesn't count toward its floor's or its building's chance, and Try instead doesn't suggest it. On a floor's plan its seats are drawn without colours. Once it is for you, it is like any other place. The exception is one that only some of those students may use, such as upper years: it shows its chance, but Try instead doesn't suggest it.

Rooms that a department books itself never have a chance, since nobody can walk in and sit down. They have a link to the booking page instead. The rules are in [`lib/access.ts`](../lib/access.ts), and the programs are in [`data/programs.ts`](../data/programs.ts).

## Labels and edge pointers

A label stands in the middle of its building's roof, or as near to it as there is room between the walls ([`lib/map/footing.ts`](../lib/map/footing.ts)). It shows the building's name and seat chance, or only the name if it is closed or has no estimate. On phones the name is left out except on the chosen building, so a closed one is only a dot. Labels never cover each other, and on a desktop they also keep clear of the popup, the key, the map credit, Reset view and the note under the top bar. Where there isn't room, the less important ones shrink to a coloured dot. The open building comes first, then one the keyboard is on, then the better seat chance, then the larger building ([`lib/map/declutter.ts`](../lib/map/declutter.ts)).

Every study building out of view has a pointer at the edge of the map, which takes you there and opens it. Pointers that would overlap merge into one that shows how many buildings it stands for and leads to the nearest. Narrow maps have fewer pointers and leave out the names ([`lib/map/edges.ts`](../lib/map/edges.ts)).

## Looking at another time

The chip in the top bar shows "Now" or the picked time, such as "Fri 3 PM", or "Jan 12, 3 PM" from a week ahead, always in Toronto time. It offers now, in an hour, in three hours and tomorrow at 10 AM (this morning, before 6 AM), and a date field that takes any time from the start of yesterday to 30 days ahead. The time stays picked when you go to All spots and back.

While a new time loads, the old figures stay up, dimmed, until the new ones arrive. If the new ones can't be loaded, the old ones are taken away. Study rooms have times from now to about two weeks ahead, which is when Western opens a day for booking. On any other day they have no colours, and both the section and the floor's key say why.

## Opening hours

Library hours come from the libraries' own feed. Where hours are approximate, What this is based on says "Hours are approximate", and a closed building reads "Probably closed". Where they aren't known, the hours line says "Hours unknown" and the estimate assumes the building is open. When every building is closed, a line under the time chip says so, and on phones the list does.

## Loading and failing

Estimates refresh every minute while the page is visible, and as soon as you come back to it. Until the first ones arrive, buildings are plain and their labels have no percentage. If a refresh fails, the last estimates stay, with a line that says "Couldn't load seat estimates".

If the campus file doesn't load, the map area says "Couldn't load the campus map. Reload to try again." If the browser can't run WebGL, a card there links to All spots instead. On phones the list works either way.

## The opening

The server sends the top bar and an empty map area, so there is something to see at once. When the scene has been drawn for the first time, the map fades in while the camera moves a little closer, and the labels and controls follow. A press, a scroll or a key skips to the end. It plays once per page load, so going to All spots and back doesn't repeat it. The phone sheet doesn't wait for the map, because its list is useful without it. A slow load adds the line "Loading the campus map".

With reduced motion set, the map and its labels share one short fade, and from then on the map cuts to a place, or a floor, rather than gliding there.
