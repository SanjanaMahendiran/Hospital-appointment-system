const ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// "Mon, Wed, Fri" -> ['Mon','Wed','Fri']
// "Mon - Sat"     -> ['Mon','Tue','Wed','Thu','Fri','Sat']
function parseAvailability(text = '') {
  const out = new Set();
  String(text).split(',').forEach((part) => {
    const range = part.split('-').map((s) => s.trim()).filter(Boolean);
    if (range.length === 2) {
      const a = ORDER.indexOf(range[0]);
      const b = ORDER.indexOf(range[1]);
      if (a !== -1 && b !== -1 && a <= b) ORDER.slice(a, b + 1).forEach((d) => out.add(d));
    } else if (range.length === 1 && ORDER.includes(range[0])) {
      out.add(range[0]);
    }
  });
  return ORDER.filter((d) => out.has(d));
}

module.exports = { parseAvailability };