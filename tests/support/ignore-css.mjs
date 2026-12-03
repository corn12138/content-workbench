// Test-only module hook: stylesheet imports become empty modules so components load under Node.
export async function resolve(specifier, context, next) {
  if (/\.css(\?.*)?$/.test(specifier)) return { url: "data:text/javascript,export{}", shortCircuit: true };
  return next(specifier, context);
}
