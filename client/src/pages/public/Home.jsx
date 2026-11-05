import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Heart, Droplet, Building, ShieldCheck, ArrowRight, Search, 
  Activity, Calendar, CheckCircle2, MapPin, 
  Stethoscope, Check, Info
} from 'lucide-react';

const BLOOD_GROUPS = [
  { 
    code: 'O-', 
    name: 'O Negative', 
    role: 'Universal Red Cell Donor',
    canDonateTo: 'All blood groups (O-, O+, A-, A+, B-, B+, AB-, AB+)',
    canReceiveFrom: 'O- only',
    color: '#F06464', 
    note: 'Universal red blood cell donor in emergency clinical scenarios.' 
  },
  { 
    code: 'O+', 
    name: 'O Positive', 
    role: 'High Clinical Demand',
    canDonateTo: 'O+, A+, B+, AB+',
    canReceiveFrom: 'O+, O-',
    color: '#F06464', 
    note: 'Most common blood group; widely needed across hospital wards.' 
  },
  { 
    code: 'A+', 
    name: 'A Positive', 
    role: 'Steady Transfusion Demand',
    canDonateTo: 'A+, AB+',
    canReceiveFrom: 'A+, A-, O+, O-',
    color: '#0D9488', 
    note: 'One of the most requested types for routine patient transfusions.' 
  },
  { 
    code: 'A-', 
    name: 'A Negative', 
    role: 'Universal A/AB Donor',
    canDonateTo: 'A-, A+, AB-, AB+',
    canReceiveFrom: 'A-, O-',
    color: '#F06464', 
    note: 'Critical donor group for both A and AB patients.' 
  },
  { 
    code: 'B+', 
    name: 'B Positive', 
    role: 'High Regional Demand',
    canDonateTo: 'B+, AB+',
    canReceiveFrom: 'B+, B-, O+, O-',
    color: '#0D9488', 
    note: 'Significant demand across community healthcare facilities.' 
  },
  { 
    code: 'B-', 
    name: 'B Negative', 
    role: 'Rare Blood Group',
    canDonateTo: 'B-, B+, AB-, AB+',
    canReceiveFrom: 'B-, O-',
    color: '#F06464', 
    note: 'Rare group; maintaining an active donor registry is essential.' 
  },
  { 
    code: 'AB+', 
    name: 'AB Positive', 
    role: 'Universal Red Cell Recipient',
    canDonateTo: 'AB+ only',
    canReceiveFrom: 'All blood groups (Universal recipient)',
    color: '#0D9488', 
    note: 'Can safely receive red blood cells from any donor type.' 
  },
  { 
    code: 'AB-', 
    name: 'AB Negative', 
    role: 'Universal Plasma Donor',
    canDonateTo: 'AB-, AB+',
    canReceiveFrom: 'AB-, A-, B-, O-',
    color: '#F06464', 
    note: 'Universal plasma donor; emergency plasma can be given to anyone.' 
  }
];

const BLOOD_GROUP_PARAM_MAP = {
  'O-': 'O_NEGATIVE',
  'O+': 'O_POSITIVE',
  'A+': 'A_POSITIVE',
  'A-': 'A_NEGATIVE',
  'B+': 'B_POSITIVE',
  'B-': 'B_NEGATIVE',
  'AB+': 'AB_POSITIVE',
  'AB-': 'AB_NEGATIVE'
};

const Home = () => {
  const navigate = useNavigate();
  const [selectedGroup, setSelectedGroup] = useState('O-');
  const [cityInput, setCityInput] = useState('');
  const [componentType, setComponentType] = useState('whole');

  const activeGroupData = BLOOD_GROUPS.find(g => g.code === selectedGroup) || BLOOD_GROUPS[0];

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const query = new URLSearchParams();
    if (selectedGroup && BLOOD_GROUP_PARAM_MAP[selectedGroup]) {
      query.set('bloodGroup', BLOOD_GROUP_PARAM_MAP[selectedGroup]);
    }
    if (cityInput.trim()) {
      query.set('city', cityInput.trim());
    }
    const queryString = query.toString();
    navigate(`/find-donors${queryString ? `?${queryString}` : ''}`);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F7FA] text-[#172B4D]">
      
      {/* SECTION 1: HERO & BLOOD DISCOVERY SEARCH */}
      <section className="relative w-full overflow-hidden bg-gradient-to-b from-[#EFF4FF]/60 via-white to-[#F5F7FA] pt-12 md:pt-16 pb-16 md:pb-24 border-b border-[#E2E8F0]">
        {/* Subtle Clinical Ambient Lighting */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#0D9488]/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute top-20 right-10 w-80 h-80 bg-[#F06464]/10 rounded-full blur-[90px] pointer-events-none" />

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center">
          
          {/* Institutional Integrity Badges */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#E2E8F0] shadow-sm mb-6 flex-wrap justify-center">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#0D9488] uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
              VOLUNTARY DONOR COMMUNITY
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#E2E8F0] hidden sm:inline-block" />
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider hidden sm:inline-block">
              Hospital Requisition Routing
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#E2E8F0]" />
            <span className="text-xs font-bold text-[#F06464] uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F06464]" />
              Community Blood Banking
            </span>
          </div>

          {/* Value Proposition Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#142B4A] max-w-4xl tracking-tight leading-[1.15] mb-6">
            Every Drop Connected.<br className="hidden sm:inline" />
            <span className="text-[#F06464]"> Every Second Saved.</span>
          </h1>

          <p className="text-base sm:text-lg lg:text-xl text-[#64748B] max-w-2xl mb-8 leading-relaxed font-normal">
            A comprehensive digital blood management network connecting voluntary donors, clinical facilities, and participating blood banks to safeguard community supply.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12 w-full max-w-md">
            <Link 
              to="/find-donors" 
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#142B4A] hover:bg-[#1f3b64] text-white font-bold text-sm shadow-md transition-all hover:-translate-y-0.5"
            >
              <Droplet className="w-4 h-4 text-[#F06464]" />
              Find Blood Donors
            </Link>
            <Link 
              to="/register" 
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F06464] hover:bg-[#dc4c4c] text-white font-bold text-sm shadow-md transition-all hover:-translate-y-0.5"
            >
              <Heart className="w-4 h-4 fill-white" />
              Become a Donor
            </Link>
          </div>

          {/* Quick Search / Blood Availability Check Widget */}
          <div className="w-full max-w-5xl bg-white rounded-2xl p-6 md:p-8 shadow-[0_4px_24px_-4px_rgba(20,43,74,0.08)] border border-[#E2E8F0] text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 mb-5 border-b border-[#E2E8F0] gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#142B4A]">Blood Donor & Availability Search</h2>
                  <p className="text-xs text-[#64748B]">Locate voluntary donors by blood group and city</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
                <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                Donor Discovery
              </div>
            </div>

            <form onSubmit={handleQuickSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
              {/* Blood Group Selector */}
              <div className="lg:col-span-5 flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Select Blood Group</label>
                <div className="grid grid-cols-4 gap-1.5 bg-[#F5F7FA] p-1.5 rounded-xl border border-[#E2E8F0]">
                  {BLOOD_GROUPS.map((group) => {
                    const isSelected = selectedGroup === group.code;
                    return (
                      <button
                        key={group.code}
                        type="button"
                        onClick={() => setSelectedGroup(group.code)}
                        className={`py-2 rounded-lg text-center text-xs font-bold transition-all ${
                          isSelected 
                            ? 'bg-[#142B4A] text-white shadow-sm' 
                            : 'text-[#172B4D] hover:bg-white hover:text-[#142B4A]'
                        }`}
                      >
                        {group.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Component Preference */}
              <div className="lg:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Biologic Component</label>
                <select 
                  value={componentType}
                  onChange={(e) => setComponentType(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                >
                  <option value="whole">Whole Blood Units</option>
                  <option value="platelets">Apheresis Platelets</option>
                  <option value="plasma">Fresh Frozen Plasma (FFP)</option>
                  <option value="redcells">Packed Red Blood Cells (PRBC)</option>
                </select>
              </div>

              {/* City Input */}
              <div className="lg:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#64748B]">City / Location</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 absolute left-3 top-3.5 text-[#64748B]" />
                  <input 
                    type="text" 
                    placeholder="e.g. Gurugram, Delhi" 
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    className="w-full h-11 pl-9 pr-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#142B4A] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  />
                </div>
              </div>

              {/* Search Submit Button */}
              <div className="lg:col-span-2">
                <button 
                  type="submit"
                  className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D9488] hover:bg-[#0b7a70] text-white font-bold text-xs shadow-sm transition-colors"
                >
                  <Search className="w-4 h-4" />
                  Search Donors
                </button>
              </div>
            </form>

            {/* Quick Compatibility Guidance Note */}
            <div className="mt-4 p-3 bg-[#EFF4FF] border border-[#D5E3FF] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#142B4A] text-white">
                  Type {activeGroupData.code}
                </span>
                <span className="text-xs text-[#172B4D]">
                  <strong className="font-bold">{activeGroupData.name}:</strong> {activeGroupData.note}
                </span>
              </div>
              <Link 
                to={`/find-donors?bloodGroup=${BLOOD_GROUP_PARAM_MAP[activeGroupData.code]}`}
                className="text-xs font-bold text-[#0D9488] hover:text-[#0b7a70] inline-flex items-center gap-1 shrink-0"
              >
                Find Matching Donors <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* SECTION 2: REGIONAL BLOOD RESERVE & COMPATIBILITY MATRIX */}
      <section className="w-full py-16 md:py-20 bg-white px-4 sm:px-6 lg:px-8 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">Compatibility & Demand Guide</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight">
                Blood Group Compatibility & Clinical Demand Guide
              </h2>
              <p className="text-sm text-[#64748B] mt-1">
                Standard ABO/Rh compatibility rules and general transfusion demand profiles.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B] bg-[#F5F7FA] px-3.5 py-1.5 rounded-lg border border-[#E2E8F0]">
                <Info className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Illustrative reference data — not live blood availability.</span>
              </div>
            </div>
          </div>

          {/* 8 Blood Group Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {BLOOD_GROUPS.map((group) => (
              <div 
                key={group.code}
                className="bg-[#F5F7FA] rounded-2xl p-5 border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:shadow-md transition-all relative overflow-hidden flex flex-col justify-between"
              >
                <div className={`absolute top-0 left-0 right-0 h-1.5 ${group.color === '#F06464' ? 'bg-[#F06464]' : 'bg-[#0D9488]'}`} />
                
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-3xl font-extrabold text-[#142B4A] tracking-tight">{group.code}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      group.color === '#F06464' 
                        ? 'bg-rose-100 text-rose-700' 
                        : 'bg-teal-100 text-teal-800'
                    }`}>
                      {group.role}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-[#142B4A] mb-3">{group.name}</p>

                  <div className="space-y-2 mb-4 text-xs">
                    <div className="p-2 bg-white rounded-lg border border-[#E2E8F0]">
                      <span className="text-[10px] font-bold text-[#64748B] uppercase block">Can Donate Red Cells To</span>
                      <span className="text-xs font-medium text-[#172B4D] mt-0.5 block">{group.canDonateTo}</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg border border-[#E2E8F0]">
                      <span className="text-[10px] font-bold text-[#64748B] uppercase block">Can Receive Red Cells From</span>
                      <span className="text-xs font-medium text-[#172B4D] mt-0.5 block">{group.canReceiveFrom}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] flex justify-between items-center text-xs">
                  <span className="text-[11px] text-[#64748B]">Reference Guide</span>
                  <Link 
                    to={`/find-donors?bloodGroup=${BLOOD_GROUP_PARAM_MAP[group.code]}`} 
                    className="font-bold text-[#0D9488] hover:underline flex items-center gap-0.5"
                  >
                    Find Donors →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Clinical Info Note */}
          <div className="mt-8 bg-[#EFF4FF] border border-[#D5E3FF] rounded-xl p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#142B4A] text-white flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <p className="text-sm text-[#142B4A] font-medium leading-relaxed">
                <strong>Community Readiness:</strong> Maintaining active voluntary registries across all blood groups ensures hospital facilities can quickly coordinate transfusions during medical emergencies.
              </p>
            </div>
            <Link 
              to="/register" 
              className="whitespace-nowrap px-4 py-2 rounded-lg bg-[#142B4A] hover:bg-[#1f3b64] text-white text-xs font-bold transition-colors shrink-0"
            >
              Register Your Blood Group
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 3: THREE-WAY ECOSYSTEM ROLE CARDS */}
      <section className="w-full py-16 md:py-24 bg-[#F5F7FA] px-4 sm:px-6 lg:px-8 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-[#0D9488]">Unified Platform</span>
            <h2 className="text-3xl font-extrabold text-[#142B4A] mt-1.5 tracking-tight">
              Connecting Every Member of the Lifeline Chain
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-2">
              Coordinating voluntary donors, clinical transfusion teams, and blood bank staff in one secure platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            
            {/* Card 1: For Donors */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#F06464] mb-6">
                  <Heart className="w-6 h-6 fill-[#F06464]" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">For Voluntary Donors</span>
                <h3 className="text-xl font-bold text-[#142B4A] mt-1 mb-3">Save Lives in Your Community</h3>
                <p className="text-sm text-[#64748B] mb-6 leading-relaxed">
                  Join a registered community of lifesavers. Track your donation history, schedule appointments, and receive notifications when your blood group is needed.
                </p>
                <ul className="space-y-3 text-xs sm:text-sm text-[#172B4D] mb-6">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Quick digital registration & profile</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Appointment scheduling with local banks</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Donation history & certificates</span>
                  </li>
                </ul>
              </div>
              <Link 
                to="/register" 
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#F5F7FA] hover:bg-[#142B4A] text-[#142B4A] hover:text-white font-bold text-xs transition-all border border-[#E2E8F0]"
              >
                Register as a Donor <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card 2: For Hospitals */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-[#0D9488] mb-6">
                  <Building className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">For Hospitals & Clinics</span>
                <h3 className="text-xl font-bold text-[#142B4A] mt-1 mb-3">Clinical Requisitions</h3>
                <p className="text-sm text-[#64748B] mb-6 leading-relaxed">
                  Submit blood requests directly to participating blood banks. Monitor fulfillment status, verify donor matching, and coordinate emergency supplies.
                </p>
                <ul className="space-y-3 text-xs sm:text-sm text-[#172B4D] mb-6">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Direct online blood requisitions</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Routine and emergency urgency tiers</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Cross-matching & fulfillment logging</span>
                  </li>
                </ul>
              </div>
              <Link 
                to="/login" 
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#142B4A] hover:bg-[#1f3b64] text-white font-bold text-xs transition-all shadow-sm"
              >
                Hospital Portal Login <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card 3: For Blood Banks */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#142B4A] mb-6">
                  <Droplet className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">For Blood Bank Centers</span>
                <h3 className="text-xl font-bold text-[#142B4A] mt-1 mb-3">Inventory & Processing</h3>
                <p className="text-sm text-[#64748B] mb-6 leading-relaxed">
                  Manage donor intake, conduct medical screenings, perform component separation, and track storage units across facility branches.
                </p>
                <ul className="space-y-3 text-xs sm:text-sm text-[#172B4D] mb-6">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Donor intake & appointment check-in</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Laboratory testing & component separation</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>Multi-branch inventory status management</span>
                  </li>
                </ul>
              </div>
              <Link 
                to="/login" 
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#F5F7FA] hover:bg-[#142B4A] text-[#142B4A] hover:text-white font-bold text-xs transition-all border border-[#E2E8F0]"
              >
                Staff & Admin Login <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* SECTION 4: EMERGENCY COORDINATION SECTION */}
      <section className="w-full py-12 md:py-16 bg-white px-4 sm:px-6 lg:px-8 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto">
          <div className="bg-[#142B4A] text-white rounded-3xl p-6 sm:p-10 lg:p-12 shadow-xl relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-[#F06464]/20 to-transparent pointer-events-none" />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold w-fit">
                  <span className="w-2 h-2 rounded-full bg-[#F06464]" />
                  Clinical Emergency Support
                </div>
                
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
                  Hospital Blood Request Coordination
                </h2>
                
                <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                  Participating clinical partners can issue priority blood requisitions for urgent surgical, trauma, and maternal healthcare needs. All requisitions are logged and processed through authenticated hospital portals.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3">
                  <div className="flex flex-col">
                    <span className="text-xl font-bold text-[#0D9488]">Digital</span>
                    <span className="text-xs text-slate-400">Order Logging</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xl font-bold text-[#0D9488]">Multi-Tier</span>
                    <span className="text-xs text-slate-400">Urgency Routing</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xl font-bold text-[#0D9488]">Authorized</span>
                    <span className="text-xs text-slate-400">Clinical Facilities</span>
                  </div>
                </div>
              </div>

              {/* Hospital Access CTA Box */}
              <div className="lg:col-span-5 bg-white text-[#172B4D] rounded-2xl p-6 sm:p-8 shadow-md border border-[#E2E8F0]">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#F06464] flex items-center justify-center mb-4">
                  <Building className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-[#142B4A] mb-1">Healthcare Partner Access</h3>
                <p className="text-xs text-[#64748B] mb-6 leading-relaxed">
                  Sign in with your hospital credentials to submit or monitor active blood requests.
                </p>
                <div className="space-y-3">
                  <Link 
                    to="/login"
                    className="w-full py-3 px-4 rounded-xl bg-[#F06464] hover:bg-[#dc4c4c] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    Hospital Sign In <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link 
                    to="/register"
                    className="w-full py-3 px-4 rounded-xl bg-[#F5F7FA] hover:bg-[#E2E8F0] text-[#142B4A] font-bold text-xs transition-all flex items-center justify-center gap-2 border border-[#E2E8F0]"
                  >
                    Register New Clinical Facility
                  </Link>
                </div>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: HOW IT WORKS (THE 4-STEP CHAIN) */}
      <section className="w-full py-16 md:py-24 bg-[#F5F7FA] px-4 sm:px-6 lg:px-8 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-[#0D9488]">Simple & Secure</span>
            <h2 className="text-3xl font-extrabold text-[#142B4A] mt-1.5 tracking-tight">The 4-Step Donation Process</h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-2">
              From appointment scheduling to hospital delivery, every donation follows standard medical protocols.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                icon: Calendar,
                title: 'Register & Schedule',
                desc: 'Create your donor account and book an appointment with your nearest partner blood center.',
                duration: 'Takes ~2 minutes'
              },
              {
                step: '02',
                icon: Activity,
                title: 'Health Screening',
                desc: 'A brief confidential check of hemoglobin, blood pressure, and general health ensures donor safety.',
                duration: 'Routine check'
              },
              {
                step: '03',
                icon: Droplet,
                title: 'Safe Donation',
                desc: 'Comfortable 10-15 minute collection handled by trained healthcare staff with single-use sterile kits.',
                duration: '10-15 minutes'
              },
              {
                step: '04',
                icon: ShieldCheck,
                title: 'Testing & Transfusion',
                desc: 'Your blood is tested, processed into components, and dispatched to patients in need.',
                duration: 'Saves up to 3 lives'
              }
            ].map((item) => (
              <div 
                key={item.step}
                className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-9 h-9 rounded-xl bg-[#EFF4FF] text-[#142B4A] text-sm font-extrabold flex items-center justify-center border border-[#D5E3FF]">
                      {item.step}
                    </span>
                    <item.icon className="w-5 h-5 text-[#0D9488]" />
                  </div>
                  <h4 className="text-base font-bold text-[#142B4A] mb-2">{item.title}</h4>
                  <p className="text-xs text-[#64748B] leading-relaxed mb-4">{item.desc}</p>
                </div>
                <div className="pt-3 border-t border-[#E2E8F0] text-[11px] font-semibold text-[#0D9488]">
                  {item.duration}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 6: DONOR ELIGIBILITY CHECKLIST */}
      <section className="w-full py-16 md:py-20 bg-white px-4 sm:px-6 lg:px-8 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            
            <div className="lg:col-span-7 flex flex-col gap-4">
              <span className="text-xs font-bold uppercase tracking-widest text-[#0D9488]">Indian 2025 Guidelines</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight">
                Donor Selection & Eligibility Criteria
              </h2>
              <p className="text-sm text-[#64748B] leading-relaxed mb-1">
                Criteria based on the official 2025 Indian Guidelines for Blood Donor Selection. Final eligibility is determined by the blood centre's medical officer after mandatory clinical screening.
              </p>

              <div className="space-y-2.5">
                {[
                  'Minimum age: 18 years',
                  'First-time donor maximum age: 60 years (repeat donors: up to 65 years)',
                  'Donor weight: At least 45 kg (for 350 ml donation); more than 55 kg (for 450 ml donation)',
                  'Haemoglobin: At least 12.5 g/dL',
                  'Whole blood donation interval: 90 days for male donors; 120 days for female donors',
                  'Good general health and feeling well on donation day'
                ].map((guideline, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 bg-[#F5F7FA] rounded-xl border border-[#E2E8F0]">
                    <div className="w-5 h-5 rounded-full bg-teal-100 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-[#172B4D]">{guideline}</span>
                  </div>
                ))}
              </div>

              <div className="mt-2 p-3.5 bg-[#EFF4FF] border border-[#D5E3FF] rounded-xl flex items-start gap-3">
                <Info className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                <p className="text-xs text-[#142B4A] leading-relaxed">
                  <strong>Medical Officer Assessment:</strong> Final donor eligibility is determined and certified by the blood centre's medical officer after pre-donation clinical evaluation and haemoglobin screening.
                </p>
              </div>
            </div>

            {/* Donor CTA Box */}
            <div className="lg:col-span-5 bg-[#EFF4FF] border border-[#D5E3FF] rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#142B4A] text-white flex items-center justify-center mb-6 shadow-sm">
                  <Stethoscope className="w-6 h-6 text-[#0D9488]" />
                </div>
                <h3 className="text-xl font-bold text-[#142B4A] mb-2">Ready to Make an Impact?</h3>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed mb-6">
                  One whole blood donation takes less than an hour from arrival to departure and can help provide vital components for up to three patients in clinical need.
                </p>
              </div>
              <div className="space-y-3">
                <Link 
                  to="/register"
                  className="w-full py-3.5 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0b7a70] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  Create Your Donor Profile <ArrowRight className="w-4 h-4" />
                </Link>
                <Link 
                  to="/find-donors"
                  className="w-full py-3.5 px-4 rounded-xl bg-white hover:bg-[#F5F7FA] text-[#142B4A] font-bold text-xs transition-colors flex items-center justify-center gap-2 border border-[#E2E8F0]"
                >
                  Search Available Donors
                </Link>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* SECTION 7: FINAL CALL TO ACTION BANNER */}
      <section className="w-full py-16 md:py-24 bg-[#F5F7FA] px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-3xl bg-gradient-to-r from-[#142B4A] to-[#1f3b64] text-white p-8 sm:p-12 lg:p-16 text-center shadow-xl relative overflow-hidden">
          <div className="max-w-2xl mx-auto relative z-10 flex flex-col items-center gap-6">
            <span className="px-3.5 py-1 rounded-full bg-teal-900/60 border border-[#0D9488]/40 text-teal-300 text-xs font-bold uppercase tracking-wider">
              Community Health Lifeline
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
              One Donation Takes 15 Minutes. It Lasts a Lifetime.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Join voluntary registered donors across your region. Receive notifications when your blood group is needed for hospital patients.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full pt-2">
              <Link 
                to="/register" 
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#F06464] hover:bg-[#dc4c4c] text-white font-bold text-sm shadow-md transition-all hover:-translate-y-0.5"
              >
                Register as a Donor
              </Link>
              <Link 
                to="/find-donors" 
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all border border-white/20"
              >
                Search Blood Donors
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};

export default Home;
