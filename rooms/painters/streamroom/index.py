p='/home/claude/loudbox/index.html'; s=open(p,newline='').read()
for a,b in ((' Dragon’s Hoard, Meadow and Dojo)',' Dragon’s Hoard, Meadow, Dojo and Gaming Room)'),("dojo: 'Whole hall', sky: 'Whole sky'","dojo: 'Whole hall', streamroom: 'Whole desk', sky: 'Whole sky'"),("streamroom: { name: 'Gaming Room', group: 'Town'","streamroom: { name: 'Gaming Room', group: 'Rooms'"),("'streamer setup desk pc bedroom rgb lights'","'streamer setup desk pc bedroom rgb lights old computer desktop windows retro 90s crt monitor lava lamp pixel files'"),("dojo: 'Dojo', sky: 'Sky' }","dojo: 'Dojo', streamroom: 'Desk', sky: 'Sky' }")):
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
open(p,'w',newline='').write(s)
