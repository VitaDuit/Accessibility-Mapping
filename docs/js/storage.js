// Austauschbares Speichermodul: app.js ruft nur saveRecord(record) auf.
const Storage = {
  async saveRecord(record) {
    if (CONFIG.backend === "supabase") return this._supabase(record);
    return this._local(record);
  },

  // Nur zum Testen: nichts wird verschickt, Daten landen in der Konsole.
  async _local(record) {
    console.log("TEST-Speicherung:", record);
    return true;
  },

  // Supabase per REST (keine Bibliothek nötig). Der anon key ist öffentlich sichtbar;
  // Row-Level-Security muss ausschließlich INSERT erlauben.
  async _supabase(record) {
    const { url, anonKey, table } = CONFIG.supabase;
    const res = await fetch(`${url}/rest/v1/${table}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey,
                 Authorization: `Bearer ${anonKey}`, Prefer: "return=minimal" },
      body: JSON.stringify({ participant_id: record.participant_id, type: record.type, payload: record })
    });
    if (!res.ok) throw new Error("Speichern fehlgeschlagen: " + res.status);
    return true;
  }
};
