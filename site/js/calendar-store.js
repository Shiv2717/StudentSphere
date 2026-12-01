function calendarDateKey(date) {
  return [String(date.getFullYear()).padStart(4,'0'),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}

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
          title:String(event.title || "Untitled event").trim().slice(0,160) || "Untitled event", date:event.date,
          description:String(event.description || "").slice(0,2000),
          tags:Array.isArray(event.tags) ? event.tags.filter(tag => typeof tag === "string").slice(0,16) : []
        });
      }
      tx.set(marker,{imported:true});
    });
  }
  if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
}
