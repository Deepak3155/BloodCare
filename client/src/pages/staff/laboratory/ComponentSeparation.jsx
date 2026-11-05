import React, { useState } from 'react';
import { separateComponents } from '../../../features/laboratory/services/laboratoryApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { toast } from '../../../components/ui/Toast';
import { 
  FlaskConical, CheckCircle2, ArrowLeft, Droplet, 
  Layers, Package, ShieldCheck, ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';

const ComponentSeparation = () => {
  const [unitId, setUnitId] = useState('');
  const [prbc, setPrbc] = useState(true);
  const [prbcVolume, setPrbcVolume] = useState(250);
  const [plasma, setPlasma] = useState(true);
  const [plasmaVolume, setPlasmaVolume] = useState(200);
  const [platelets, setPlatelets] = useState(false);
  const [plateletsVolume, setPlateletsVolume] = useState(50);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const totalYield = (prbc ? Number(prbcVolume) || 0 : 0) +
                     (plasma ? Number(plasmaVolume) || 0 : 0) +
                     (platelets ? Number(plateletsVolume) || 0 : 0);

  const handleSeparate = async (e) => {
    e.preventDefault();
    if (!unitId.trim()) {
      toast.error('Please enter a verified Whole Blood Unit ID or DIN');
      return;
    }

    setLoading(true);
    try {
      const components = [];
      if (prbc) {
        const vol = Number(prbcVolume);
        if (!vol || vol <= 0) {
          toast.error('Please enter a valid volume for Packed RBCs');
          setLoading(false);
          return;
        }
        components.push({ componentType: 'PRBC', volume: vol });
      }
      if (plasma) {
        const vol = Number(plasmaVolume);
        if (!vol || vol <= 0) {
          toast.error('Please enter a valid volume for Fresh Frozen Plasma');
          setLoading(false);
          return;
        }
        components.push({ componentType: 'PLASMA', volume: vol });
      }
      if (platelets) {
        const vol = Number(plateletsVolume);
        if (!vol || vol <= 0) {
          toast.error('Please enter a valid volume for Platelets');
          setLoading(false);
          return;
        }
        components.push({ componentType: 'PLATELETS', volume: vol });
      }

      if (components.length === 0) {
        toast.error('Select at least one target component to extract');
        setLoading(false);
        return;
      }

      const res = await separateComponents(unitId.trim(), { components });
      setResult(res.data.data.components);
      toast.success('Whole blood unit separated into components successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Component separation failed. Verify unit is AVAILABLE and released.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto pt-2">
      <Link
        to="/staff/laboratory"
        className="flex items-center text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Laboratory Queue
      </Link>

      {/* Header */}
      <div className="flex items-center space-x-3.5 mb-2">
        <div className="w-11 h-11 bg-teal-50 text-[#0D9488] rounded-xl flex items-center justify-center border border-teal-100 shadow-xs shrink-0">
          <FlaskConical className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Component Separation</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Fractionate verified whole blood units into Packed RBCs, Fresh Frozen Plasma, and Platelets
          </p>
        </div>
      </div>

      {!result ? (
        <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-slate-50/70 border-b border-slate-200/80 px-6 py-4">
              <h2 className="text-sm font-bold text-[#142B4A] uppercase tracking-wider">
                Component Fractionation Protocol
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ensure centrifugation speed and storage temperature criteria are strictly observed
              </p>
            </div>

            <form onSubmit={handleSeparate} className="p-6 space-y-6">
              {/* Step 1: Parent Unit Identification */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Parent Unit DIN / Identifier
                </label>
                <Input
                  required
                  type="text"
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  placeholder="Enter verified Whole Blood DIN (e.g. BCU-2026-000001 or MongoDB ID)"
                  className="rounded-lg py-2.5 font-mono text-sm focus:border-[#0D9488] focus:ring-[#0D9488]"
                />
                <p className="text-xs text-slate-500 mt-1.5 flex items-center">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1 text-[#0D9488] shrink-0" />
                  Parent unit must have passed infectious marker screening and be in AVAILABLE status.
                </p>
              </div>

              {/* Step 2: Target Components & Yields */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Select Components & Specify Yield Volume
                  </p>
                  <span className="text-xs font-medium text-slate-500">
                    Total Child Yield: <strong className="text-[#142B4A]">{totalYield} ml</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* PRBC */}
                  <div
                    className={`flex flex-col p-3.5 rounded-xl border transition-all ${
                      prbc
                        ? 'border-rose-400 bg-rose-50/60 text-rose-900 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => setPrbc(!prbc)}>
                        <Droplet className={`w-4 h-4 ${prbc ? 'text-rose-600 fill-rose-500' : 'text-slate-400'}`} />
                        <span className="font-semibold text-xs">Packed RBC (PRBC)</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={prbc}
                        onChange={(e) => setPrbc(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                    </div>
                    {prbc ? (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min="50"
                            max="450"
                            value={prbcVolume}
                            onChange={(e) => setPrbcVolume(e.target.value)}
                            className="h-8 text-xs font-medium bg-white border-rose-200"
                          />
                          <span className="text-xs text-slate-500 font-semibold">ml</span>
                        </div>
                        <span className="text-[10px] text-slate-500 block">Store 2-6°C</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 mt-auto pt-2">Not selected</span>
                    )}
                  </div>

                  {/* FFP */}
                  <div
                    className={`flex flex-col p-3.5 rounded-xl border transition-all ${
                      plasma
                        ? 'border-amber-400 bg-amber-50/60 text-amber-900 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => setPlasma(!plasma)}>
                        <Droplet className={`w-4 h-4 ${plasma ? 'text-amber-600 fill-amber-500' : 'text-slate-400'}`} />
                        <span className="font-semibold text-xs">Fresh Frozen Plasma</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={plasma}
                        onChange={(e) => setPlasma(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                    </div>
                    {plasma ? (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min="50"
                            max="350"
                            value={plasmaVolume}
                            onChange={(e) => setPlasmaVolume(e.target.value)}
                            className="h-8 text-xs font-medium bg-white border-amber-200"
                          />
                          <span className="text-xs text-slate-500 font-semibold">ml</span>
                        </div>
                        <span className="text-[10px] text-slate-500 block">Store ≤-18°C</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 mt-auto pt-2">Not selected</span>
                    )}
                  </div>

                  {/* Platelets */}
                  <div
                    className={`flex flex-col p-3.5 rounded-xl border transition-all ${
                      platelets
                        ? 'border-teal-400 bg-teal-50/60 text-teal-900 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => setPlatelets(!platelets)}>
                        <Droplet className={`w-4 h-4 ${platelets ? 'text-[#0D9488] fill-[#0D9488]' : 'text-slate-400'}`} />
                        <span className="font-semibold text-xs">Platelet Concentrate</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={platelets}
                        onChange={(e) => setPlatelets(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#0D9488] focus:ring-[#0D9488]"
                      />
                    </div>
                    {platelets ? (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min="20"
                            max="100"
                            value={plateletsVolume}
                            onChange={(e) => setPlateletsVolume(e.target.value)}
                            className="h-8 text-xs font-medium bg-white border-teal-200"
                          />
                          <span className="text-xs text-slate-500 font-semibold">ml</span>
                        </div>
                        <span className="text-[10px] text-slate-500 block">Agitation 20-24°C</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 mt-auto pt-2">Not selected</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                <Link to="/staff/laboratory">
                  <Button type="button" variant="outline" size="sm" className="rounded-lg">
                    Cancel
                  </Button>
                </Link>
                <Button
                  type="submit"
                  size="sm"
                  isLoading={loading}
                  className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs px-6 py-2 text-sm font-semibold"
                >
                  <Layers className="w-4 h-4 mr-2" />
                  Process Component Separation
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-emerald-200 bg-emerald-50/30 shadow-xs overflow-hidden">
          <CardContent className="p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 mb-4 border border-emerald-200">
              <CheckCircle2 className="h-8 w-8 text-emerald-700" />
            </div>
            <h2 className="text-xl font-bold text-[#142B4A] mb-1 tracking-tight">
              Components Generated Successfully
            </h2>
            <p className="text-xs text-slate-600 mb-6 max-w-md mx-auto">
              Parent whole blood unit was fractionated. The following child components have been registered and added to active inventory.
            </p>

            <div className="space-y-2.5 mb-6 text-left max-w-md mx-auto">
              {result.map((c) => (
                <div
                  key={c.componentCode}
                  className="flex justify-between items-center bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs"
                >
                  <div className="flex items-center">
                    <Droplet className="w-4 h-4 text-[#0D9488] mr-2 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-800">
                        {c.componentType?.replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {c.volume ? `${c.volume} ml` : 'Standard volume'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-xs text-[#142B4A] bg-slate-100 px-2 py-1 rounded">
                    {c.componentCode}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-3">
              <Button
                onClick={() => {
                  setResult(null);
                  setUnitId('');
                }}
                variant="outline"
                size="sm"
                className="rounded-lg border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
              >
                Fractionate Another Unit
              </Button>
              <Link to="/staff/inventory">
                <Button
                  size="sm"
                  className="rounded-lg bg-[#142B4A] hover:bg-[#1E3A5F] text-white shadow-xs"
                >
                  <Package className="w-4 h-4 mr-1.5" />
                  View in Inventory
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ComponentSeparation;
