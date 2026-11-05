import React, { useEffect, useState, useCallback } from 'react';
import { getSettings, updateSetting } from '../../features/settings/services/settingsApi';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { toast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Settings, Save, AlertTriangle } from 'lucide-react';
import useAuthStore from '../../store/authStore';

const SystemSettings = () => {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editValues, setEditValues] = useState({});
  const [saving, setSaving] = useState(null);
  const [confirmUpdate, setConfirmUpdate] = useState(null);
  
  const { user } = useAuthStore();
  const role = user?.role;

  const loadSettings = useCallback(async () => {
    try {
      const res = await getSettings();
      const items = res.data.data.items || res.data.data || [];
      setSettings(Array.isArray(items) ? items : []);
      
      // Initialize edit values
      const initialValues = {};
      (Array.isArray(items) ? items : []).forEach(s => {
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
      
      toast.success('Setting updated successfully');
      await loadSettings();
    } catch (err) {
      if (err.response?.status === 409) {
        toast.error('Concurrent modification detected. Setting has been refreshed. Please review the new value.');
        await loadSettings();
      } else {
        toast.error(err.response?.data?.message || 'Failed to update setting');
      }
    } finally {
      setSaving(null);
      setConfirmUpdate(null);
    }
  };

  if (loading) return <LoadingSpinner text="Loading system settings..." />;

  // Filter out any sensitive settings just in case the backend sent them
  const safeSettings = settings.filter(s => 
    !s.settingKey.toLowerCase().includes('secret') && 
    !s.settingKey.toLowerCase().includes('key') && 
    !s.settingKey.toLowerCase().includes('password') &&
    !s.settingKey.toLowerCase().includes('token')
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">System Configuration</h2>
          <p className="text-gray-500 mt-1">
            {role === 'SUPER_ADMIN' ? 'Global system parameters and defaults' : 'Blood Bank specific overrides'}
          </p>
        </div>
      </div>

      {safeSettings.length === 0 ? (
        <Card>
          <CardContent className="p-12">
            <EmptyState 
              icon={Settings}
              title="No settings available"
              description="There are no configurable settings available for your current scope."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {safeSettings.map(setting => (
            <Card key={setting._id} className="overflow-hidden">
              <div className="flex flex-col md:flex-row">
                <div className="bg-gray-50 p-6 md:w-1/3 border-r border-gray-200">
                  <div className="flex items-center space-x-2 mb-2">
                    <h3 className="font-bold text-gray-900">{setting.settingKey}</h3>
                    {setting.bloodBankId ? (
                      <Badge variant="primary" className="text-[10px]">Bank Override</Badge>
                    ) : (
                      <Badge variant="default" className="text-[10px] bg-gray-200 text-gray-700">Global Default</Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 mb-4">{setting.description || 'System configuration parameter'}</p>
                  
                  <div className="text-xs text-gray-500 space-y-1">
                    <p>Type: <span className="font-mono">{setting.dataType}</span></p>
                    <p>Last Update: {new Date(setting.updatedAt).toLocaleDateString()}</p>
                  </div>
                </div>
                
                <div className="p-6 md:w-2/3 flex flex-col justify-center">
                  <div className="flex space-x-3">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Current Value</label>
                      {setting.dataType === 'BOOLEAN' ? (
                        <select 
                          className="w-full p-2 border border-gray-300 rounded-md focus:ring-red-500 focus:border-red-500"
                          value={editValues[setting._id]}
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
                        />
                      )}
                    </div>
                    <div className="flex items-end">
                      <Button 
                        onClick={() => setConfirmUpdate(setting)}
                        isLoading={saving === setting._id}
                        disabled={
                          saving !== null || 
                          editValues[setting._id] === (typeof setting.settingValue === 'object' ? JSON.stringify(setting.settingValue) : String(setting.settingValue))
                        }
                      >
                        <Save className="h-4 w-4 mr-2" /> Save
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog 
        isOpen={!!confirmUpdate}
        onClose={() => setConfirmUpdate(null)}
        onConfirm={handleUpdate}
        title="Confirm Setting Update"
        description={<>
          Are you sure you want to change <strong>{confirmUpdate?.settingKey}</strong>?
          This may immediately affect system behavior {confirmUpdate?.bloodBankId ? 'for your blood bank' : 'globally'}.
        </>}
        confirmText="Update Setting"
      />
    </div>
  );
};

export default SystemSettings;
