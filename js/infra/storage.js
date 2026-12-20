import { isId } from '../core/validate.js';

const PREFIX = 'clouddeploy:v2:';
const INDEX = `${PREFIX}plans:index`;
const SETTINGS = `${PREFIX}settings`;
const planKey = (id) => `${PREFIX}plan:${id}`;

export function createStorage(getStorage = () => localStorage) {
  function guarded(work) {
    try { return { ok: true, value: work(getStorage()) }; }
    catch (error) { return { ok: false, error: error.message }; }
  }

  function ids(storage) {
    const value = JSON.parse(storage.getItem(INDEX) ?? '[]');
    if (!Array.isArray(value) || value.length > 20 || new Set(value).size !== value.length || !value.every(isId)) {
      throw new Error('本機方案索引無法讀取。');
    }
    return value;
  }

  return {
    listPlans: () => guarded((storage) => ids(storage).map((id) => JSON.parse(storage.getItem(planKey(id)))).filter(Boolean)),
    loadPlan: (id) => guarded((storage) => {
      if (!isId(id)) throw new Error('方案 ID 格式無效。');
      return JSON.parse(storage.getItem(planKey(id)));
    }),
    savePlan: (plan) => guarded((storage) => {
      if (!isId(plan.planId)) throw new Error('方案 ID 格式無效。');
      const text = JSON.stringify(plan);
      if (new TextEncoder().encode(text).byteLength > 1024 * 1024) throw new Error('方案超過 1 MiB，請下載 JSON。');
      const index = ids(storage);
      const isNew = !index.includes(plan.planId);
      if (isNew && index.length === 20) throw new Error('已保存 20 個方案，請先匯出或移除舊方案。');
      const key = planKey(plan.planId);
      const previous = storage.getItem(key);
      storage.setItem(key, text);
      if (isNew) {
        try { storage.setItem(INDEX, JSON.stringify([...index, plan.planId])); }
        catch (error) {
          if (previous === null) storage.removeItem(key);
          else storage.setItem(key, previous);
          throw error;
        }
      }
      return plan.planId;
    }),
    removePlan: (id) => guarded((storage) => {
      if (!isId(id)) throw new Error('方案 ID 格式無效。');
      const index = ids(storage);
      storage.setItem(INDEX, JSON.stringify(index.filter((item) => item !== id)));
      storage.removeItem(planKey(id));
    }),
    readSettings: () => guarded((storage) => JSON.parse(storage.getItem(SETTINGS))),
    saveSettings: (options) => guarded((storage) => storage.setItem(SETTINGS, JSON.stringify(options))),
    clearProjectData: () => guarded((storage) => {
      const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
      keys.filter((key) => key?.startsWith(PREFIX)).forEach((key) => storage.removeItem(key));
    }),
  };
}

export const storage = createStorage();
