async function importDeviceEvents(student) {
  const key = 'events:' + student.id;
  const raw = localStorage.getItem(key);
  if (!raw) return;
  const events = JSON.parse(raw);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const signature = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  for (let start = 0; start < events.length; start += 100) {
    const marker = student.collection('calendarImports').doc(signature + '-' + start);
    await accountApp.firestore().runTransaction(async tx => {
      if ((await tx.get(marker)).exists) return;
      for (const event of events.slice(start,start+100)) {
        tx.set(student.collection('events').doc(), {
          title:event.title, date:event.date, description:event.description || '',
          tags:Array.isArray(event.tags) ? event.tags : []
        });
      }
      tx.set(marker,{imported:true});
    });
  }
  if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
}
