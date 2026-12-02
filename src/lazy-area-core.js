export function createAreaLoader(definitions,importer=path=>import(path)){
 const pending=new Map();
 return async name=>{if(!definitions[name])throw new Error('Área desconhecida.');if(!pending.has(name)){const task=(async()=>{const [first,...rest]=definitions[name].modules;const module=await importer(first);for(const path of rest)await importer(path);return module})();pending.set(name,task);task.catch(()=>{if(pending.get(name)===task)pending.delete(name)})}return pending.get(name)};
}
