import {pageSource} from './page-source.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [page,app,elm,ui]=await Promise.all([read('src/index.html'),pageSource(),read('elm/ContactsPanel.elm'),read('typescript/ui.ts')]);

test('the contacts panel is drawn only by its Elm view, in place in the right panel',()=>{
 assert.match(page,/<div id="contacts-panel-root"><\/div>/);
 for(const id of ['contacts','contacts-count','torpedo-tracks'])assert.doesNotMatch(page,new RegExp(`id="${id}"`),'index.html must not keep a static #'+id);
 assert.doesNotMatch(page,/class="contacts-panel"/);
 for(const id of ['contacts','contacts-count','torpedo-tracks'])assert.match(elm,new RegExp(`id "${id}"`),'the Elm view renders #'+id);
 assert.doesNotMatch(app,/\$\('(contacts|contacts-count|torpedo-tracks)'\)/);
 assert.doesNotMatch(ui,/contactRow|updateContactRow/,'the page no longer builds contact rows');
 assert.match(app,/globalThis\.Elm\.ContactsPanel\.init\(\{node:\$\('contacts-panel-root'\)\}\)/);
 // The stylesheets select the section, #contacts as its child, and each row's parts.
 assert.match(elm,/section \[ class "contacts-panel" \]\n\s+\[ div \[ class "section-heading" \]/);
 assert.match(elm,/\[ span \[ class "contact-icon" \] \[ text c\.icon \]\n\s+, span \[ class "contact-summary" \] \[ strong \[\] \[ text c\.title \], small \[\] \[ text c\.detail \] \]\n\s+, span \[ class "contact-bearing" \] \[ text c\.bearing \]/);
 assert.match(elm,/button\n\s+\[ class "contact-row"\n\s+, classList \[ \( "active", c\.selected \) \]\n\s+, attribute "data-contact" c\.id/);
});

test('an empty list says so, and a selection is the page\'s, turning a working periscope',()=>{
 assert.match(elm,/if List\.isEmpty r\.contacts then\n\s+div \[ id "contacts" \] \[ div \[ class "empty-contacts" \] \[ text "Listening to the dark\.", br \[\] \[\], text "Contacts will appear as you hear them\." \] \]/);
 const handler=app.match(/contactsPanel\.ports\.contactOrder\.subscribe\(\(\{id,seq\}\)=>\{(.*)\}\);/)[1];
 assert.equal(handler,"page.contactsHandled=Math.max(page.contactsHandled,seq);page.selected=id;page.gunTarget=page.selected;const c=page.state.contacts.find(c=>c.id===page.selected);"+
  "if(c&&page.view==='scope'&&feedActive(page.state,'scope')&&canIssue(page.state,page.context())){page.state.scopeSteerBearing=null;page.state.scopeAngle=relativeBearing(c.bearing,page.state.heading);}page.updateUI();");
 // The reading is worded by typescript/page-readings.ts (tests/page-readings.test.mjs) and sent with the handled count.
 assert.ok(app.includes("page.contactsPanel.ports.contactsReading.send(contactsPanelReading(s,page.selected,page.contactsHandled));"));
 // A selection is held until handled.
 assert.match(elm,/if reading\.handled >= model\.seq then/);
 assert.match(elm,/contactOrder \{ id = chosen, seq = model\.seq \+ 1 \}/);
});
