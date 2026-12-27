# What testers who built nothing found: studio (27 Dec)

## Said
- [bad] Changing the shape of the edit leaves the preview in the old shape, so the film is squashed or stretched. 9:16 looks like a flat wide strip, 21:9 looks too narrow. It stays wrong while playing and only comes right when the window's size changes. Somebody making a phone video sees a broken picture and works on it with wrong handles.
  Steps: Put a film in, click 16:9 at the top right, choose 9:16, 1:1 or 21:9. Or: Edits > New Phone 9:16 while an edit of another shape is open, then put a film in.
  Place: studio/stage.js fit() sets the size of .st-frame and doesn't seem to run when p.w/p.h change; only the canvas gets its new size (Show.fit in studio/play.js). Likely spot: changed() or reset() in studio/studio.js, or the 'canvas' callback
- [bad] In an empty edit the first film you click can't be seen. The welcome page (Make a video, Pick a video ...) stays in front of it. The film plays, with sound and a moving clock, behind that page. This is the first thing a newcomer does.
  Steps: New edit, tab Videos, click a film once, press the round play button.
  Place: studio/stage.js empty() does ask for E.src, but it is only called from steps() in studio/studio.js, and source() there doesn't call it when a film is opened or closed
- [bad] 'Cut to the beat' leaves black holes when any clip on the timeline is shorter than a bar, for example after cutting by hand first. The short clip gets every n-th place and doesn't fill it. Nothing warns; it says 'Done'.
  Steps: A: films of 6 s, 1.2 s and 5 s plus a song, Cut to the beat, every bar, 30 s. B: two whole films and a song, press S at 0:00, then Cut to the beat.
  Place: studio/auto.js toBeat(): len: Math.min(len, ... a.left / speed). A part that is too short is laid down as it is, instead of taking the next film or filling up
- [medium] Ctrl+Z while a clip is being dragged or trimmed doesn't cancel the drag. It undoes the step before, the drag goes on, and letting go is stored as a new step, which empties Redo. In both tries the whole song was gone and Redo couldn't bring it back. Delete during a drag deletes the clip and the next mouse move throws an error.
  Steps: Three films and a song added last; hold a clip, move it, press Ctrl+Z with the button down, move on, let go. The same with the end of a clip. Then the same with Delete.
  Place: studio/studio.js key(): undo, redo, del, split and paste don't ask whether time.drag or stage.drag is running; studio/time.js moving() line 118
- [medium] Escape in a number field takes the typed number over instead of putting the old one back, and it also deselects the clip, so the panel changes to 'This edit'. The next Escape closes the whole editor.
  Steps: Pick a clip, click the number at Angle, type 45, press Escape. Or Size, 25, Escape.
  Place: studio/ui.js knob(): Escape calls t.blur(), and the blur listener runs typed(). The keydown is stopped but not prevented, so the dialog's 'cancel' event most likely still reaches Editor.escape()
- [medium] One click on a card in Text, Effects or Transitions does nothing and says nothing, while a click on a film or song opens it. A beginner clicks 'Title' and nothing happens. The plus only shows under the mouse, and the Text tab has no line that explains it (Effects and Transitions do say to pull).
  Steps: Tab Text, click a card once; tab Transitions, click Dissolve; tab Effects, click Exposure.
  Place: studio/shelf.js click(): only items with o.at react
- [medium] Space doesn't play after a click on a film card, a tab of the material or a track's switch, because that button keeps the keyboard. On a track's eye, Space presses the eye again and changes the track. Right after opening a film to look at it, Space is the key one reaches for, and nothing plays. It does work after the timeline's tool buttons.
  Steps: Click a film card, press Space. Click the eye of a track, press Space.
  Place: studio/studio.js key(): the line that returns for Space on button/.st-card, with an exception only for .st-play and .st-tools
- [small] S with the playhead at the very beginning cuts on the first beat at .04 s and leaves a clip one picture long that can't be seen. It later spoils 'Cut to the beat' (see above). Alt+S at the same place rightly says there is nothing to cut.
  Steps: Films and the song Warehouse Nine, playhead at 0:00, press S.
  Place: studio/studio.js split(): a beat closer than a few pictures to a clip's edge should not count
- [small] Looking at a song first shows a black picture and an empty black bar: no waveform, no cover, no beats. 'From here' and 'To here' have to be set blind. Also, while a film or song is being looked at, the playhead of the edit below moves along although the edit isn't playing.
  Steps: Tab Songs, click a song, press play.
  Place: studio/stage.js strip(): only draws for m.kind 'video'; studio/time.js place() seems to use E.t, which is the source's time then
- [small] Locking a track makes its head jump inwards by 14 px on both sides, and its name is cut: 'Vid...', 'So...'.
  Steps: Click the lock of a track.
  Place: class 'locked' on .st-head meets the player's own rule .locked { margin: 0 14px 30px ... } in index.html line 2634
- [small] S over a film on a locked track gives a wrong reason: 'There is no clip under the playhead to cut.' or 'No picture here. Shift+S cuts the song, too.' The film is in plain sight. Pulling a locked clip says nothing in a toast; only Delete says 'This track is locked.'
  Steps: Lock the video track, playhead over the film, press S.
  Place: studio/studio.js split(): locked clips are filtered out before the message is chosen
- [small] The clock counts pictures after the point but looks like hundredths of a second: at 1.5 s it says 0:01.12 (24 pictures a second). The panel writes lengths the same way ('0:05.00 long'), while 'Make the video' uses plain seconds. Nothing on the clock tells a beginner.
  Steps: Put the playhead at 1.5 s in an edit of 24 pictures a second and read the clock.
  Place: studio/ui.js clock(). A colon before the pictures, or a tooltip, would do

Held: Held although I tried: trims pulled far past both ends (stop at the neighbor, the film's end or one picture); Alt+S exactly on an edge; clips dropped over others, on the song and below the window; Escape during a drag; letters, minus, zero, huge and empty values in Size; Del, S, C and Ctrl+Z inside a number; keys while typing a title and the edit's name; slip and slide far too far; copy over occupied places; Ctrl+D; Shift+Del; a whole track deleted and brought back; zoom to both ends; a corner handle pulled through the middle; right clicks on clips, gaps, ruler, song and track head; Tab through all 128 stops; starting and stopping a file. Pictures of 1100x700, 900x600, 2560x1440, the default, Daylight and Pirate Storm showed no overlaps worth a fault; at 900x600 the fade dots lie on clip names and the tab Transitions is cut until one scrolls. Escape with nothing selected closes the editor: the log calls that a decision, but it threw me out several times.
NOT TESTED: Speed and even playing (the processor draws here), anything only an ear can judge, Edge and Windows with their real fonts, a finished file (I stopped it at about 11 %), files dropped from outside, touch, controllers, screen readers, the hint line for beginners (it was already marked as known in this copy's settings), Pirate Storm at any size but 1600x900. Two faults rest partly on one try: Delete during a drag, and Space on a track's eye. My tries left the edits 'New edit 2' to 'New edit 20' in this copy's list and set its look to the classic set. No code changed, nothing committed. Scripts and logs: <war>/wt/studio/scratch/test-hands/
