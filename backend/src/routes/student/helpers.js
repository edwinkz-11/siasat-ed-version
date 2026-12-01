const identity = (p) => [`NIM: ${p.nim}`, `Nama: ${p.name}`, `Program Studi: ${p.study_program} (${p.faculty})`];

module.exports = { identity };
