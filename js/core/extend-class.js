/* ============================================================
   Next Cube Pro -- big classes in several files
   ============================================================ */

// A class that is too long for one file is continued in others:
//   extendClass(CubeTimer, class { openSessions() { ... } });
// adds the methods to CubeTimer exactly as if they were written inside it.
function extendClass(target, part) {
    const copy = (from, to, skip) => {
        for (const name of Object.getOwnPropertyNames(from)) {
            if (skip.includes(name)) continue;
            if (Object.prototype.hasOwnProperty.call(to, name)) throw new Error(`${target.name}.${name} is defined twice`);
            Object.defineProperty(to, name, Object.getOwnPropertyDescriptor(from, name));
        }
    };
    copy(part.prototype, target.prototype, ['constructor']);
    copy(part, target, ['length', 'name', 'prototype']);
}
