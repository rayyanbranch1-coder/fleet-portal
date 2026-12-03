"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { AlertTriangle, FileText, Plus, Share2, Truck, LogOut, Upload } from "lucide-react";

export default function AdminDashboard() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [driverId, setDriverId] = useState("");
  const [insuranceExpiry, setInsuranceExpiry] = useState("");
  const [inspectionExpiry, setInspectionExpiry] = useState("");

  const [docTitle, setDocTitle] = useState("");
  const [docVehicleId, setDocVehicleId] = useState("");
  const [docExpiry, setDocExpiry] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/");

    const { data: vData } = await supabase.from("vehicles").select("*, profiles(full_name, license_expiry)");
    const { data: dData } = await supabase.from("profiles").select("*").eq("role", "driver");
    const { data: docData } = await supabase.from("documents").select("*, vehicles(plate_number), profiles(full_name)").order("created_at", { ascending: false });

    setVehicles(vData || []);
    setDrivers(dData || []);
    setDocuments(docData || []);
    setLoading(false);
  };

  const getDaysLeft = (dateString: string) => {
    if (!dateString) return 999;
    const diff = new Date(dateString).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 3600 * 24));
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase.from("vehicles").insert([{
      plate_number: plate,
      model,
      driver_id: driverId || null,
      insurance_expiry: insuranceExpiry,
      inspection_expiry: inspectionExpiry,
    }]);
    setPlate(""); setModel(""); setDriverId(""); setInsuranceExpiry(""); setInspectionExpiry("");
    fetchData();
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !docVehicleId) return;
    setUploading(true);

    const selectedVehicle = vehicles.find((v) => v.id === docVehicleId);
    const fileExt = file.name.split(".").pop();
    const filePath = `${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage.from("transport-docs").upload(filePath, file);
    if (uploadError) {
      alert("خطأ في رفع الملف: تأكد من إعداد صلاحيات Storage");
      setUploading(false);
      return;
    }

    await supabase.from("documents").insert([{
      title: docTitle,
      file_path: filePath,
      vehicle_id: docVehicleId,
      driver_id: selectedVehicle?.driver_id || null,
      expiry_date: docExpiry || null,
    }]);

    setDocTitle(""); setDocVehicleId(""); setDocExpiry(""); setFile(null);
    setUploading(false);
    fetchData();
  };

  const handleShareDoc = async (filePath: string, title: string) => {
    const { data } = await supabase.storage.from("transport-docs").createSignedUrl(filePath, 86400);
    if (data?.signedUrl) {
      navigator.clipboard.writeText(data.signedUrl);
      alert(`تم نسخ رابط مشاركة وثيقة "${title}" (صالح لمدة 24 ساعة) — يمكنك إرساله للسائق عبر واتساب مباشرة.`);
    }
  };

  if (loading) return <div className="p-10 text-center text-blue-600 font-bold">جاري تحميل بيانات الأسطول...</div>;

  const alerts: { label: string; days: number }[] = [];
  vehicles.forEach((v) => {
    const insDays = getDaysLeft(v.insurance_expiry);
    const inspDays = getDaysLeft(v.inspection_expiry);
    if (insDays <= 30) alerts.push({ label: `تأمين المركبة (${v.plate_number})`, days: insDays });
    if (inspDays <= 30) alerts.push({ label: `الفحص الدوري للمركبة (${v.plate_number})`, days: inspDays });
  });
  drivers.forEach((d) => {
    const licDays = getDaysLeft(d.license_expiry);
    if (licDays <= 30) alerts.push({ label: `رخصة السائق (${d.full_name})`, days: licDays });
  });

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border">
        <div className="flex items-center gap-3">
          <Truck className="w-7 h-7 text-blue-600" />
          <h1 className="text-xl font-bold">لوحة إدارة الأسطول والوثائق</h1>
        </div>
        <button
          onClick={async () => { await supabase.auth.signOut(); router.push("/"); }}
          className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg text-sm font-semibold"
        >
          <LogOut className="w-4 h-4" /> تسجيل الخروج
        </button>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border">
        <h2 className="text-lg font-bold flex items-center gap-2 mb-4 text-amber-600">
          <AlertTriangle className="w-5 h-5" /> تنبيهات انتهاء التأمين والرخص ({alerts.length})
        </h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-emerald-600 bg-emerald-50 p-3 rounded-lg">جميع التأمينات والفحوصات والرخص سارية لأكثر من 30 يوماً.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {alerts.map((a, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg border flex justify-between items-center text-sm font-semibold ${
                  a.days < 0 ? "bg-red-50 border-red-200 text-red-700" : "bg-amber-50 border-amber-200 text-amber-800"
                }`}
              >
                <span>{a.label}</span>
                <span>{a.days < 0 ? `منتهي منذ ${Math.abs(a.days)} يوم` : `ينتهي خلال ${a.days} يوم`}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={handleAddVehicle} className="bg-white p-6 rounded-xl shadow-sm border space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><Plus className="w-5 h-5 text-blue-600" /> إضافة مركبة جديدة</h2>
          <input type="text" required placeholder="رقم اللوحة (مثال: أ ب ج 1234)" value={plate} onChange={(e) => setPlate(e.target.value)} className="w-full p-2.5 border rounded-lg text-sm" />
          <input type="text" placeholder="نوع وموديل المركبة (مثال: شاحنة مرسيدس 2023)" value={model} onChange={(e) => setModel(e.target.value)} className="w-full p-2.5 border rounded-lg text-sm" />
          <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className="w-full p-2.5 border rounded-lg text-sm">
            <option value="">-- اختر السائق المسؤول (اختياري) --</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-500">انتهاء التأمين</label>
              <input type="date" required value={insuranceExpiry} onChange={(e) => setInsuranceExpiry(e.target.value)} className="w-full p-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-500">انتهاء الفحص الدوري</label>
              <input type="date" required value={inspectionExpiry} onChange={(e) => setInspectionExpiry(e.target.value)} className="w-full p-2 border rounded-lg text-sm" />
            </div>
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700">حفظ المركبة</button>
        </form>

        <form onSubmit={handleUploadDoc} className="bg-white p-6 rounded-xl shadow-sm border space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><Upload className="w-5 h-5 text-emerald-600" /> رفع ومشاركة وثيقة نقل</h2>
          <input type="text" required placeholder="عنوان الوثيقة (مثال: بطاقة تشغيل / بوليصة شحن)" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className="w-full p-2.5 border rounded-lg text-sm" />
          <select required value={docVehicleId} onChange={(e) => setDocVehicleId(e.target.value)} className="w-full p-2.5 border rounded-lg text-sm">
            <option value="">-- اختر المركبة المرتبطة --</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate_number} ({v.profiles?.full_name || "بدون سائق"})</option>)}
          </select>
          <div>
            <label className="text-xs text-slate-500">تاريخ انتهاء الوثيقة (اختياري)</label>
            <input type="date" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} className="w-full p-2 border rounded-lg text-sm" />
          </div>
          <input type="file" required accept=".pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-sm border p-2 rounded-lg" />
          <button type="submit" disabled={uploading} className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-semibold hover:bg-emerald-700">
            {uploading ? "جاري الرفع..." : "رفع ومشاركة مع السائق"}
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-blue-600" /> وثائق النقل المشاركة</h2>
        {documents.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد وثائق مرفوعة حتى الآن.</p>
        ) : (
          <div className="space-y-2">
            {documents.map((doc) => (
              <div key={doc.id} className="flex flex-wrap justify-between items-center p-3 bg-slate-50 border rounded-lg text-sm gap-2">
                <div className="font-semibold text-slate-800">{doc.title}</div>
                <div className="text-slate-600">المركبة: {doc.vehicles?.plate_number || "-"}</div>
                <div className="text-slate-600">السائق: {doc.profiles?.full_name || "-"}</div>
                <div className="text-slate-600">الانتهاء: {doc.expiry_date || "غير محدد"}</div>
                <button
                  onClick={() => handleShareDoc(doc.file_path, doc.title)}
                  className="flex items-center gap-1 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg hover:bg-blue-100 font-semibold"
                >
                  <Share2 className="w-4 h-4" /> نسخ رابط السائق
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
