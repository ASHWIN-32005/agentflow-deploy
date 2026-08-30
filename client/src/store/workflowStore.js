import { create } from 'zustand';
import api from '@/services/api';

export const useWorkflowStore = create((set, get) => ({
  workflows: [],
  pagination: null,
  dashboard: null,
  current: null,
  loading: false,
  error: null,

  async fetchDashboard() {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get('/workflows/dashboard');
      set({ dashboard: data.data, loading: false });
    } catch (err) {
      set({ error: err?.response?.data?.message || 'Failed to load dashboard', loading: false });
    }
  },

  async fetchWorkflows(params = {}) {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get('/workflows', { params });
      set({ workflows: data.data.items, pagination: data.data.pagination, loading: false });
    } catch (err) {
      set({ error: err?.response?.data?.message || 'Failed to load workflows', loading: false });
    }
  },

  async fetchWorkflow(id) {
    set({ loading: true, error: null, current: null });
    try {
      const { data } = await api.get(`/workflows/${id}`);
      set({ current: data.data.workflow, loading: false });
      return data.data.workflow;
    } catch (err) {
      set({ error: err?.response?.data?.message || 'Failed to load workflow', loading: false });
      return null;
    }
  },

  async createWorkflow(payload) {
    const { data } = await api.post('/workflows', payload);
    return data.data.workflow;
  },

  async generateWorkflow(prompt) {
    const { data } = await api.post('/workflows/generate', { prompt });
    return data.data;
  },

  async updateWorkflow(id, payload) {
    const { data } = await api.put(`/workflows/${id}`, payload);
    set({ current: data.data.workflow });
    set((state) => ({
      workflows: state.workflows.map((w) => ((w._id || w.id) === id ? data.data.workflow : w)),
    }));
    return data.data.workflow;
  },

  async duplicateWorkflow(id) {
    const { data } = await api.post(`/workflows/${id}/duplicate`);
    return data.data.workflow;
  },

  async deleteWorkflow(id) {
    await api.delete(`/workflows/${id}`);
    set((state) => ({ workflows: state.workflows.filter((w) => (w._id || w.id) !== id) }));
  },

  async executeWorkflow(id, inputs = {}) {
    const { data } = await api.post(`/workflows/${id}/execute`, { inputs });
    return data.data.execution;
  },

  setCurrent(workflow) {
    set({ current: workflow });
  },
}));
