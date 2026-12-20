import React, { useEffect, useState, useCallback } from 'react';
import { getSettings, updateSetting } from '../../features/settings/services/settingsApi';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Settings, Save, ShieldCheck, RefreshCw } from 'lucide-react';
import useAuthStore from '../../store/authStore';

export default function SystemSettings() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editValues, setEditValues] = useState({});
  const [saving, setSaving] = useState(null);
  const [confirmUpdate, setConfirmUpdate] = useState(null);
  
  const { user } = useAuthStore();
  const role = user?.role;

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSettings();
      const items = res.data?.data?.items || res.data?.data || [];
      const list = Array.isArray(items) ? items : [];
      setSettings(list);
      
      const initialValues = {};
      list.forEach(s => {
        initialValues[s._id] = typeof s.settingValue === 'object' ? JSON.stringify(s.settingValue) : String(s.settingValue);
      });
      setEditValues(initialValues);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load system settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleUpdate = async () => {
    if (!confirmUpdate) return;
    
    setSaving(confirmUpdate._id);
    try {
      let payloadValue = editValues[confirmUpdate._id];
      if (confirmUpdate.dataType === 'NUMBER') payloadValue = Number(payloadValue);
      if (confirmUpdate.dataType === 'BOOLEAN') payloadValue = payloadValue === 'true';
      if (confirmUpdate.dataType === 'JSON') payloadValue = JSON.parse(payloadValue);

      await updateSetting({
        settingKey: confirmUpdate.settingKey,
        settingValue: payloadValue,
        bloodBankId: confirmUpdate.bloodBankId
      });
      
      toast.success('Configuration parameter updated and recorded in audit ledger');
      await loadSettings();
    } catch (err) {
      if (err.response?.status === 409) {
        toast.error('Concurrent modification detected. Setting refreshed. Please review current value.');
        await loadSettings();
      } else {
        toast.error(err.response?.data?.message || 'Failed to update setting');
      }
    } finally {
      setSaving(null);
      setConfirmUpdate(null);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center items-center">
        <LoadingSpinner text="Loading system configuration ledger..." />
      </div>
    );
  }

  // Filter out any sensitive settings just in case the backend sent them
  const safeSettings = settings.filter(s => 
    !s.settingKey.toLowerCase().includes('secret') && 
    !s.settingKey.toLowerCase().includes('key') && 
    !s.settingKey.toLowerCase().includes('password') &&
    !s.settingKey.toLowerCase().includes('token')
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">System Configuration</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              Audit Tracked
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            {role === 'SUPER_ADMIN' ? 'Global platform operational parameters, appointment thresholds and eligibility rules.' : 'Blood Bank specific operational overrides.'}
          </p>
        </div>
        <div>
          <Button 
            variant="outline" 
            onClick={loadSettings}
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {safeSettings.length === 0 ? (
        <Card className="border border-[#E2E8F0] shadow-sm">
          <CardContent className="p-12 text-center">
            <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 text-[#0D9488] flex items-center justify-center mx-auto mb-4">
              <Settings className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#142B4A]">No Configurable Parameters</h3>
            <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
              {role === 'SUPER_ADMIN' 
                ? 'Global runtime parameters are loaded directly from the system configuration registry. If default parameters are not yet populated, initialize them via seed or contact platform operations.'
                : 'No blood bank specific operational overrides are active. Default platform policies are automatically applied.'}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={loadSettings}
                className="border-[#E2E8F0] text-xs text-[#172B4D]"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Re-check Parameters
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {safeSettings.map(setting => {
            const originalVal = typeof setting.settingValue === 'object' 
              ? JSON.stringify(setting.settingValue) 
              : String(setting.settingValue);
            const isChanged = editValues[setting._id] !== originalVal;

            return (
              <div 
                key={setting._id} 
                className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden flex flex-col md:flex-row hover:border-slate-300 transition-colors"
              >
                <div className="bg-[#F5F7FA] p-5 md:w-2/5 border-b md:border-b-0 md:border-r border-[#E2E8F0] space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#142B4A]">{setting.settingKey}</span>
                    {setting.bloodBankId ? (
                      <Badge variant="primary" className="text-[10px]">Bank Override</Badge>
                    ) : (
                      <Badge variant="default" className="text-[10px] bg-slate-200 text-slate-700">Global Default</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">{setting.description || 'System runtime operational parameter'}</p>
                  
                  <div className="text-[11px] text-[#64748B] space-y-0.5 pt-1">
                    <p>Format: <span className="font-mono font-semibold text-[#172B4D]">{setting.dataType}</span></p>
                    <p>Modified: {new Date(setting.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>
                
                <div className="p-5 md:w-3/5 flex flex-col justify-center">
                  <div className="flex items-end gap-3">
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                        Configured Value
                      </label>
                      {setting.dataType === 'BOOLEAN' ? (
                        <select 
                          className="w-full h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                          value={editValues[setting._id] || 'false'}
                          onChange={(e) => setEditValues({...editValues, [setting._id]: e.target.value})}
                        >
                          <option value="true">True / Enabled</option>
                          <option value="false">False / Disabled</option>
                        </select>
                      ) : (
                        <Input 
                          value={editValues[setting._id] || ''}
                          onChange={(e) => setEditValues({...editValues, [setting._id]: e.target.value})}
                          placeholder={`Enter ${setting.dataType.toLowerCase()} value`}
                          className="text-xs bg-[#F5F7FA]"
                        />
                      )}
                    </div>
                    <div>
                      <Button 
                        onClick={() => setConfirmUpdate(setting)}
                        isLoading={saving === setting._id}
                        disabled={saving !== null || !isChanged}
                        className={isChanged ? 'bg-[#0D9488] hover:bg-[#0b7a6f] text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed'}
                        size="sm"
                      >
                        <Save className="w-3.5 h-3.5 mr-1.5" /> Save
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Safety Notice */}
      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3 text-xs text-slate-600">
        <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold text-[#142B4A]">Clinical Safety Enforcement</h4>
          <p className="mt-0.5">
            Operational parameter modifications take immediate effect across connected branch nodes. Core clinical boundaries (including minimum 45 kg donor eligibility, volume safety thresholds, and laboratory release protocols) are enforced at the database level and cannot be overridden through UI configuration.
          </p>
        </div>
      </div>

      {/* Confirm Update Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmUpdate)}
        onClose={() => setConfirmUpdate(null)}
        onConfirm={handleUpdate}
        title="Confirm Setting Update"
        message={`Are you sure you want to update parameter "${confirmUpdate?.settingKey}" to "${editValues[confirmUpdate?._id]}"? This change will be permanently logged in the security audit stream.`}
        confirmText="Update Setting"
        variant="primary"
      />
    </div>
  );
}
