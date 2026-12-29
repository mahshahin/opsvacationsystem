import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  Clock,
  User,
  BadgeInfo,
  AlertTriangle,
  Save,
  Printer,
  FileText,
  Search,
  X,
  Layers,
  ChevronDown,
  ChevronUp,
  Edit2,
  Megaphone,
  EyeOff,
} from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../components/AdminLayout";

const API_URL = import.meta.env.VITE_API_URL || "";

const initialConfirmModal = {
  isOpen: false,
  requestId: null,
  action: null,
  employeeName: "",
  leaveTypeLabel: "",
  duration: 0,
};

const initialReasonModal = {
  isOpen: false,
  employeeName: "",
  leaveTypeLabel: "",
  reason: "",
};

const initialEditModal = {
  isOpen: false,
  requestId: null,
  employeeName: "",
  leaveTypeLabel: "",
  startDate: "",
  endDate: "",
};

const AdminDashboard = () => {
  const [pendingRequests, setPendingRequests] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({
    requestId: null,
    action: null,
  });

  const [monthlyLeaveLimit, setMonthlyLeaveLimit] = useState("");
  const [currentMonthlyLeaveLimit, setCurrentMonthlyLeaveLimit] =
    useState(null);
  const [monthlyLimitLoading, setMonthlyLimitLoading] = useState(true);
  const [savingMonthlyLimit, setSavingMonthlyLimit] = useState(false);

  const [confirmModal, setConfirmModal] = useState(initialConfirmModal);
  const [reasonModal, setReasonModal] = useState(initialReasonModal);
  const [editModal, setEditModal] = useState(initialEditModal);
  const [isEditing, setIsEditing] = useState(false);
  
  const [employees, setEmployees] = useState([]);
  const [addLeaveModal, setAddLeaveModal] = useState({
    isOpen: false,
    employeeId: "",
    leaveType: "annual",
    startDate: "",
    endDate: "",
    reason: "",
    loading: false,
  });

  const calculateLeaveDays = (startDate, endDate) => {
    if (!startDate || !endDate) return 0;
    const [sy, sm, sd] = String(startDate).split("T")[0].split("-").map(Number);
    const [ey, em, ed] = String(endDate).split("T")[0].split("-").map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
    const startUtc = Date.UTC(sy, sm - 1, sd);
    const endUtc = Date.UTC(ey, em - 1, ed);
    if (endUtc < startUtc) return 0;
    return Math.floor((endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1;
  };

  const calculatedAddLeaveDays = calculateLeaveDays(
    addLeaveModal.startDate,
    addLeaveModal.endDate
  );
  const isAddLeaveDateRangeInvalid =
    Boolean(addLeaveModal.startDate && addLeaveModal.endDate) &&
    calculatedAddLeaveDays === 0;
  const [employeeDropdownOpen, setEmployeeDropdownOpen] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");

  const startDateRef = useRef(null);
  const endDateRef = useRef(null);

  const [expandedGroups, setExpandedGroups] = useState({});

  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [announcementLoading, setAnnouncementLoading] = useState(false);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [announcement, setAnnouncement] = useState({
    enabled: false,
    title: "",
    message: "",
    type: "info",
    updatedAt: null,
  });

  const ANNOUNCEMENT_TYPES = [
    {
      value: "info",
      label: "معلومة",
      activeClass: "border-blue-500 bg-blue-50 text-blue-800",
      bannerClass: "border-blue-200 bg-blue-50 text-blue-900",
      iconClass: "bg-blue-100 text-blue-600",
    },
    {
      value: "warning",
      label: "تنبيه",
      activeClass: "border-amber-500 bg-amber-50 text-amber-800",
      bannerClass: "border-amber-200 bg-amber-50 text-amber-900",
      iconClass: "bg-amber-100 text-amber-600",
    },
    {
      value: "urgent",
      label: "عاجل",
      activeClass: "border-red-500 bg-red-50 text-red-800",
      bannerClass: "border-red-200 bg-red-50 text-red-900",
      iconClass: "bg-red-100 text-red-600",
    },
    {
      value: "success",
      label: "تحديث",
      activeClass: "border-emerald-500 bg-emerald-50 text-emerald-800",
      bannerClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
      iconClass: "bg-emerald-100 text-emerald-600",
    },
  ];

  const toggleGroup = (empId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [empId]: !prev[empId]
    }));
  };

  const printedAt = useMemo(() => {
    return new Date().toLocaleString("ar-EG");
  }, []);

  const extractMonthlyLimit = (data) => {
    const value = data?.monthlyLeaveLimit ?? data?.value ?? 0;
    const parsed = Number(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const fetchPendingRequests = async () => {
    try {
      const response = await fetch(`${API_URL}/api/admin/pending-requests`);
      const data = await response.json();

      if (response.ok) {
        setPendingRequests(Array.isArray(data) ? data : []);
      } else {
        toast.error(data.message || "فشل تحميل الطلبات");
      }
    } catch (err) {
      toast.error("حدث خطأ في الاتصال بالسيرفر");
    } finally {
      setLoading(false);
    }
  };

  const fetchMonthlyLeaveLimit = async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/admin/leave-rules/monthly-limit`,
      );
      const data = await response.json();

      if (response.ok) {
        const limit = extractMonthlyLimit(data);
        setMonthlyLeaveLimit(String(limit));
        setCurrentMonthlyLeaveLimit(limit);
      } else {
        toast.error(data.message || "فشل تحميل الحد الشهري للإجازات");
      }
    } catch (err) {
      toast.error("حدث خطأ أثناء تحميل إعدادات الإجازات");
    } finally {
      setMonthlyLimitLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`${API_URL}/api/admin/employees`);
      const data = await response.json();
      if (response.ok) {
        setEmployees(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAnnouncement = async () => {
    try {
      setAnnouncementLoading(true);
      const response = await fetch(`${API_URL}/api/admin/announcement`);
      const data = await response.json();
      if (response.ok && data.announcement) {
        const nextAnnouncement = {
          enabled: Boolean(data.announcement.enabled),
          title: data.announcement.title || "",
          message: data.announcement.message || "",
          type: data.announcement.type || "info",
          updatedAt: data.announcement.updatedAt || null,
        };
        setAnnouncement(nextAnnouncement);
        setAnnouncementOpen(
          Boolean(nextAnnouncement.enabled && nextAnnouncement.message.trim())
        );
      }
    } catch (err) {
      console.error("Error fetching announcement:", err);
    } finally {
      setAnnouncementLoading(false);
    }
  };

  const handleSaveAnnouncement = async (override = null) => {
    const payload = override || announcement;
    if (payload.enabled && !String(payload.message || "").trim()) {
      toast.error("برجاء كتابة نص الإشعار قبل تفعيله");
      return;
    }

    try {
      setSavingAnnouncement(true);
      const response = await fetch(`${API_URL}/api/admin/announcement`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: Boolean(payload.enabled),
          title: String(payload.title || "").trim(),
          message: String(payload.message || "").trim(),
          type: payload.type || "info",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.message || "فشل حفظ الإشعار");
        return;
      }
      if (data.announcement) {
        setAnnouncement(data.announcement);
      }
      toast.success(data.message || "تم حفظ الإشعار بنجاح");
    } catch (err) {
      toast.error("حدث خطأ أثناء حفظ الإشعار");
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleClearAnnouncement = () => {
    const cleared = {
      enabled: false,
      title: "",
      message: "",
      type: "info",
      updatedAt: null,
    };
    setAnnouncement(cleared);
    setAnnouncementOpen(false);
    handleSaveAnnouncement(cleared);
  };

  useEffect(() => {
    fetchPendingRequests();
    fetchMonthlyLeaveLimit();
    fetchAnnouncement();
    fetchEmployees();

    const interval = setInterval(() => {
      fetchPendingRequests();
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleSaveMonthlyLeaveLimit = async () => {
    const parsedLimit = Number(monthlyLeaveLimit);

    if (
      monthlyLeaveLimit === "" ||
      Number.isNaN(parsedLimit) ||
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1
    ) {
      toast.error("من فضلك أدخل عدد أيام صحيح أكبر من أو يساوي 1");
      return;
    }

    try {
      setSavingMonthlyLimit(true);

      const response = await fetch(
        `${API_URL}/api/admin/leave-rules/monthly-limit`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ monthlyLeaveLimit: parsedLimit }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.message || "فشل حفظ الحد الشهري");
        return;
      }

      const savedLimit = extractMonthlyLimit(data) || parsedLimit;

      setMonthlyLeaveLimit(String(savedLimit));
      setCurrentMonthlyLeaveLimit(savedLimit);

      toast.success(data.message || "تم تحديث الحد الشهري للإجازات بنجاح");
    } catch (err) {
      toast.error("حدث خطأ أثناء حفظ الحد الشهري");
    } finally {
      setSavingMonthlyLimit(false);
    }
  };

  const translateLeaveType = (type) => {
    switch (type) {
      case "annual":
        return "اعتيادي";
      case "casual":
        return "عارضة";
      case "compensation":
        return "بدل أعياد";
      default:
        return type;
    }
  };

  const getLeaveTypeBadgeClass = (type) => {
    switch (type) {
      case "annual":
        return "bg-blue-100 text-blue-700";
      case "casual":
        return "bg-amber-100 text-amber-700";
      case "compensation":
        return "bg-emerald-100 text-emerald-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const formatDate = (value) => {
    if (!value) return "---";
    return new Date(value).toLocaleDateString("ar-EG");
  };

  const formatTime = (value) => {
    if (!value) return "---";
    return new Date(value).toLocaleTimeString("ar-EG", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getEmployeeYearBalance = (emp, year) => {
    if (!emp) return null;
    const targetYear = Number(year) || new Date().getFullYear();
    const baseYear = Number(emp.balanceBaseYear) || 2026;
    const yearKey = String(targetYear);
    const stored = emp.balancesByYear?.[yearKey];
    if (stored && typeof stored === "object") return stored;
    if (targetYear <= baseYear) return emp.leaveBalances || null;
    const quota =
      emp.role === "admin"
        ? 0
        : Number.isFinite(Number(emp.annualLeaveQuota))
          ? Number(emp.annualLeaveQuota)
          : 21;
    return {
      annualLeaveQuota: quota,
      annual: quota,
      casual: emp.role === "admin" ? 0 : 7,
      compensation: 0,
    };
  };

  const getRemainingBalance = (req) => {
    if (req.yearBalance && req.yearBalance[req.leaveType] !== undefined) {
      return req.yearBalance[req.leaveType];
    }
    const year = req.balanceYear || (req.startDate ? new Date(req.startDate).getFullYear() : new Date().getFullYear());
    return getEmployeeYearBalance(req.employeeId, year)?.[req.leaveType] ?? 0;
  };

  const hasInsufficientBalance = (req) => {
    return getRemainingBalance(req) < req.duration;
  };

  const hasReason = (req) => Boolean(String(req?.reason || "").trim());

  const stats = useMemo(() => {
    const uniqueEmployees = new Set(pendingRequests.map(r => r.employeeId?._id || r.employeeId?.employeeCode));
    return {
      total: uniqueEmployees.size,
      annual: pendingRequests.filter((r) => r.leaveType === "annual").length,
      casual: pendingRequests.filter((r) => r.leaveType === "casual").length,
      compensation: pendingRequests.filter((r) => r.leaveType === "compensation").length,
    };
  }, [pendingRequests]);

  const filteredPendingRequests = useMemo(() => {
    if (!searchTerm.trim()) return pendingRequests;
    const term = searchTerm.trim().toLowerCase();
    return pendingRequests.filter((req) => {
      const name = req.employeeId?.name || "";
      const code = req.employeeId?.employeeCode || "";
      return (
        name.toLowerCase().includes(term) ||
        code.toLowerCase().includes(term)
      );
    });
  }, [pendingRequests, searchTerm]);

  const groupedPendingRequests = useMemo(() => {
    const map = new Map();
    filteredPendingRequests.forEach((req) => {
      const empId =
        req.employeeId?._id || req.employeeId?.employeeCode || "unknown";
      if (!map.has(empId)) {
        map.set(empId, {
          employee: req.employeeId || {
            name: "غير معروف",
            employeeCode: "---",
            jobGrade: "---",
          },
          requests: [],
        });
      }
      map.get(empId).requests.push(req);
    });

    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      const codeA = String(a.employee?.employeeCode || "").trim();
      const codeB = String(b.employee?.employeeCode || "").trim();

      const numA = Number(codeA);
      const numB = Number(codeB);

      if (!isNaN(numA) && !isNaN(numB) && codeA !== "" && codeB !== "") {
        return numA - numB;
      }
      return codeA.localeCompare(codeB, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });

    return groups;
  }, [filteredPendingRequests]);

  const openReasonModal = (req) => {
    setReasonModal({
      isOpen: true,
      employeeName: req.employeeId?.name || "غير معروف",
      leaveTypeLabel: translateLeaveType(req.leaveType),
      reason: String(req.reason || "").trim(),
    });
  };

  const closeReasonModal = () => {
    setReasonModal(initialReasonModal);
  };

  const openConfirmModal = (req, action) => {
    setConfirmModal({
      isOpen: true,
      requestId: req._id,
      action,
      employeeName: req.employeeId?.name || "غير معروف",
      leaveTypeLabel: translateLeaveType(req.leaveType),
      duration: req.duration || 0,
    });
  };

  const closeConfirmModal = () => {
    if (actionLoading.requestId) return;
    setConfirmModal(initialConfirmModal);
  };

  const executeAction = async (requestId, action) => {
    try {
      setActionLoading({ requestId, action });

      const response = await fetch(`${API_URL}/api/admin/handle-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.message || "فشل معالجة الطلب");
      } else {
        toast.success(
          `تم ${action === "approve" ? "قبول" : "رفض"} الطلب بنجاح!`,
        );
        setConfirmModal(initialConfirmModal);
        fetchPendingRequests();
      }
    } catch (err) {
      toast.error("حدث خطأ أثناء معالجة الطلب");
    } finally {
      setActionLoading({ requestId: null, action: null });
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmModal.requestId || !confirmModal.action) return;
    await executeAction(confirmModal.requestId, confirmModal.action);
  };

  const openEditModal = (req) => {
    setEditModal({
      isOpen: true,
      requestId: req._id,
      employeeName: req.employeeId?.name || "غير معروف",
      leaveTypeLabel: translateLeaveType(req.leaveType),
      startDate: new Date(req.startDate).toISOString().split('T')[0],
      endDate: new Date(req.endDate).toISOString().split('T')[0],
    });
  };

  const closeEditModal = () => {
    if (isEditing) return;
    setEditModal(initialEditModal);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsEditing(true);
      const response = await fetch(`${API_URL}/api/admin/edit-leave-request/${editModal.requestId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: editModal.startDate,
          endDate: editModal.endDate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.message || "فشل تعديل الطلب");
      } else {
        toast.success("تم تعديل الإجازة بنجاح!");
        closeEditModal();
        fetchPendingRequests();
      }
    } catch (err) {
      toast.error("حدث خطأ أثناء تعديل الطلب");
    } finally {
      setIsEditing(false);
    }
  };

  const handleAddLeaveSubmit = async (e) => {
    e.preventDefault();
    if (!addLeaveModal.startDate || !addLeaveModal.endDate) {
      toast.error("يرجى اختيار تاريخ البداية والنهاية");
      return;
    }
    if (calculatedAddLeaveDays <= 0) {
      toast.error("تاريخ نهاية الإجازة لا يمكن أن يكون قبل تاريخ البداية");
      return;
    }
    setAddLeaveModal((prev) => ({ ...prev, loading: true }));
    try {
      const response = await fetch(`${API_URL}/api/admin/add-leave-on-behalf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: addLeaveModal.employeeId,
          leaveType: addLeaveModal.leaveType,
          startDate: addLeaveModal.startDate,
          endDate: addLeaveModal.endDate,
          duration: calculatedAddLeaveDays,
          reason: addLeaveModal.reason,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.message || "فشل تسجيل الإجازة");
      } else {
        toast.success("تم تسجيل الإجازة بنجاح!");
        setAddLeaveModal({ isOpen: false, employeeId: "", leaveType: "annual", startDate: "", endDate: "", reason: "", loading: false });
        fetchPendingRequests();
      }
    } catch (err) {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setAddLeaveModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const isConfirmLoading =
    confirmModal.requestId &&
    actionLoading.requestId === confirmModal.requestId &&
    actionLoading.action === confirmModal.action;

  return (
    <AdminLayout>
      <div
        className="min-h-screen bg-gray-50 p-4 md:p-8 print:bg-white print:p-0"
        dir="rtl"
      >
        <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:mb-8 md:flex-row md:items-center md:justify-between md:p-6 print:mb-4 print:rounded-none print:border print:shadow-none">
          <div>
            <h2 className="text-xl font-bold text-gray-800 md:text-2xl">
              مراجعة طلبات الإجازة
            </h2>
            <p className="mt-1 text-sm text-gray-500 print:hidden">
              الطلبات المعلقة التي تنتظر قرار الإدارة
            </p>
            <p className="mt-1 hidden text-sm text-gray-600 print:block">
              تاريخ الطباعة: {printedAt}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={() => setAddLeaveModal((prev) => ({ ...prev, isOpen: true }))}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700"
            >
              <CheckCircle size={16} />
              تسجيل إجازة لموظف
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
            >
              <Printer size={16} />
              طباعة الطلبات
            </button>

            <div className="w-fit rounded-xl bg-yellow-100 px-4 py-2 text-sm font-bold text-yellow-800">
              صلاحيات مدير النظام
            </div>
          </div>
        </header>

        <div className="mb-6 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm md:p-6 print:hidden">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div className="flex-1">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-violet-100 p-3 text-violet-600">
                  <BadgeInfo size={20} />
                </div>

                <div>
                  <h3 className="text-lg font-black text-gray-800">
                    الحد الشهري للإجازات
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    أي طلب إجازة يتجاوز هذا العدد أو يجعل مجموع إجازات الموظف
                    خلال نفس الشهر يتعدى هذا الحد سيتم رفضه تلقائيًا.
                  </p>
                </div>
              </div>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-sm font-bold text-violet-700">
                <BadgeInfo size={16} />
                {monthlyLimitLoading
                  ? "جاري تحميل الحد الحالي..."
                  : `الحد الحالي المطبق: ${currentMonthlyLeaveLimit ?? 0} يوم`}
              </div>

              <p className="mt-3 text-xs text-gray-500">
                مثال: لو القيمة 5، أي طلب أكبر من 5 أيام أو أي مجموع إجازات في
                نفس الشهر يتعدى 5 سيتم رفضه.
              </p>
            </div>

            <div className="w-full xl:w-auto">
              <div className="grid gap-3 md:grid-cols-[240px_160px]">
                <div>
                  <label className="mb-2 block text-sm font-bold text-gray-700">
                    عدد الأيام المسموح بها شهريًا
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={monthlyLeaveLimit}
                    onChange={(e) => setMonthlyLeaveLimit(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-base font-bold text-gray-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                    placeholder="مثال: 5"
                  />
                </div>

                <button
                  onClick={handleSaveMonthlyLeaveLimit}
                  disabled={savingMonthlyLimit || monthlyLimitLoading}
                  className="mt-0 inline-flex h-[50px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 md:mt-7"
                >
                  <Save size={16} />
                  {savingMonthlyLimit ? "جاري الحفظ..." : "حفظ"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* بطاقة إشعار الشاشة الرئيسية للموظفين */}
        <div className="mb-6 overflow-hidden rounded-2xl border border-amber-100 bg-white shadow-sm print:hidden">
          <button
            type="button"
            onClick={() => setAnnouncementOpen((prev) => !prev)}
            className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-right transition hover:bg-amber-50/40 md:p-5"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-amber-100 p-3 text-amber-600">
                <Megaphone size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-gray-800 md:text-lg">
                  إشعار الشاشة الرئيسية للموظفين
                </h3>
                <p className="mt-0.5 text-xs text-gray-500 md:text-sm">
                  اكتب رسالة أو تنبيه يظهر لكل الموظفين بمجرد فتح شاشة لوحة التحكم (ويب وموبايل)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  announcement.enabled && announcement.message
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {announcementLoading
                  ? "جاري التحميل..."
                  : announcement.enabled && announcement.message
                    ? "نشط ويظهر للموظفين"
                    : "مخفي"}
              </span>
              {announcementOpen ? (
                <ChevronUp size={20} className="text-gray-400" />
              ) : (
                <ChevronDown size={20} className="text-gray-400" />
              )}
            </div>
          </button>

          {announcementOpen && (
            <div className="border-t border-gray-100 p-4 md:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-gray-600">نوع الإشعار:</span>
                  {ANNOUNCEMENT_TYPES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() =>
                        setAnnouncement((prev) => ({ ...prev, type: item.value }))
                      }
                      className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition ${
                        announcement.type === item.value
                          ? item.activeClass
                          : "border-gray-200 bg-white text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-bold text-gray-700">
                  <input
                    type="checkbox"
                    checked={announcement.enabled}
                    onChange={(e) =>
                      setAnnouncement((prev) => ({
                        ...prev,
                        enabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  إظهار للموظفين على الشاشة الرئيسية
                </label>
              </div>

              <div className="grid gap-3 md:grid-cols-1">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    عنوان الإشعار (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={announcement.title}
                    onChange={(e) =>
                      setAnnouncement((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="مثال: تنبيه مهم بخصوص إجازات يناير"
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-bold text-gray-800 outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    نص الإشعار
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={announcement.message}
                    onChange={(e) =>
                      setAnnouncement((prev) => ({
                        ...prev,
                        message: e.target.value,
                      }))
                    }
                    placeholder="اكتب هنا الرسالة التي ستظهر للموظفين..."
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-800 outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
                  />
                </div>
              </div>

              {announcement.message.trim() && (() => {
                const activeTheme =
                  ANNOUNCEMENT_TYPES.find((t) => t.value === announcement.type) ||
                  ANNOUNCEMENT_TYPES[0];
                return (
                  <div className="mt-4">
                    <div className="mb-1.5 text-[11px] font-bold text-gray-500">
                      معاينة كما سيظهر للموظف:
                    </div>
                    <div
                      className={`flex items-start gap-3 rounded-2xl border p-4 ${activeTheme.bannerClass}`}
                    >
                      <div className={`shrink-0 rounded-xl p-2 ${activeTheme.iconClass}`}>
                        <Megaphone size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        {announcement.title.trim() && (
                          <div className="text-sm font-black">
                            {announcement.title.trim()}
                          </div>
                        )}
                        <p className="mt-0.5 whitespace-pre-line text-sm leading-6">
                          {announcement.message.trim()}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                {(announcement.enabled ||
                  announcement.message.trim() ||
                  announcement.title.trim()) && (
                  <button
                    type="button"
                    onClick={handleClearAnnouncement}
                    disabled={savingAnnouncement}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-200 disabled:opacity-60"
                  >
                    <EyeOff size={16} />
                    مسح وإخفاء
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSaveAnnouncement()}
                  disabled={savingAnnouncement || announcementLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={16} />
                  {savingAnnouncement ? "جاري الحفظ..." : "حفظ الإشعار"}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 print:hidden">
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 shadow-sm">
            <div className="text-xs font-bold text-blue-700">
              إجمالي الموظفين المتقدمين
            </div>
            <div className="mt-2 text-2xl font-black text-blue-800">
              {stats.total}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="text-xs font-bold text-slate-500">اعتيادي</div>
            <div className="mt-2 text-2xl font-black text-slate-800">
              {stats.annual}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 shadow-sm">
            <div className="text-xs font-bold text-amber-700">عارضة</div>
            <div className="mt-2 text-2xl font-black text-amber-800">
              {stats.casual}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 shadow-sm">
            <div className="text-xs font-bold text-emerald-700">بدل أعياد</div>
            <div className="mt-2 text-2xl font-black text-emerald-800">
              {stats.compensation}
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between print:hidden">
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400">
              <Search size={18} />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="البحث باسم الموظف أو الكود..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pr-10 pl-10 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400 hover:text-gray-600"
                title="مسح البحث"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {searchTerm && (
            <div className="text-xs font-bold text-gray-500">
              النتائج المطابقة:{" "}
              <span className="font-extrabold text-indigo-600">
                {filteredPendingRequests.length}
              </span>{" "}
              طلب معلق
            </div>
          )}
        </div>

        <div className="space-y-6 print:space-y-4">
          {loading ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center text-gray-400 shadow-sm">
              جاري تحميل الطلبات...
            </div>
          ) : groupedPendingRequests.length > 0 ? (
            groupedPendingRequests.map((group) => {
              const emp = group.employee;
              const reqs = group.requests;
              const totalDays = reqs.reduce(
                (sum, r) => sum + (r.duration || 0),
                0,
              );
              const hasAnyInsufficient = reqs.some((r) =>
                hasInsufficientBalance(r),
              );

              return (
                <div
                  key={emp._id || emp.employeeCode || emp.name}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:shadow-md print:rounded-none print:border print:shadow-none"
                >
                  <div 
                    onClick={() => toggleGroup(emp._id || emp.employeeCode || emp.name)}
                    className="flex flex-col gap-4 border-b border-gray-100 bg-gradient-to-r from-slate-50 to-indigo-50/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6 cursor-pointer hover:bg-indigo-50/60 transition"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-200">
                        <User size={28} />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-xl font-black text-gray-900 md:text-2xl">
                            {emp.name || "غير معروف"}
                          </h3>
                          {hasAnyInsufficient && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-black text-red-700">
                              <AlertTriangle size={14} />
                              تنبيه رصيد
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-600">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            كود:{" "}
                            <strong className="rounded-lg bg-indigo-100/80 px-2.5 py-0.5 text-sm font-black text-indigo-900">
                              {emp.employeeCode || "---"}
                            </strong>
                          </span>
                          <span className="text-gray-300">•</span>
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            الدرجة:{" "}
                            <strong className="rounded-lg bg-slate-200/80 px-2.5 py-0.5 text-sm font-bold text-slate-800">
                              {emp.jobGrade || "---"}
                            </strong>
                          </span>
                          {emp.leaveBalances && (
                            <>
                              <div className="h-4 w-[1px] bg-gray-300 hidden sm:block"></div>
                              <span className="inline-flex items-center gap-1.5 font-bold">
                                الأرصدة المتبقية:
                                <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700 border border-blue-100">
                                  اعتيادي: {emp.leaveBalances.annual ?? "---"}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700 border border-amber-100">
                                  عارضة: {emp.leaveBalances.casual ?? "---"}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-100">
                                  بدل أعياد: {emp.leaveBalances.compensation ?? "---"}
                                </span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700">
                        <Layers size={14} />
                        {reqs.length}{" "}
                        {reqs.length === 1 ? "طلب معلق" : "طلبات معلقة"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800">
                        إجمالي المدة: {totalDays} يوم
                      </span>
                      <div className="mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-400 shadow-sm transition hover:bg-gray-50 hover:text-indigo-600 print:hidden">
                        {expandedGroups[emp._id || emp.employeeCode || emp.name] ? (
                          <ChevronUp size={20} />
                        ) : (
                          <ChevronDown size={20} />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={`overflow-x-auto ${expandedGroups[emp._id || emp.employeeCode || emp.name] ? 'block' : 'hidden print:block'}`}>
                    <table className="w-full text-right text-base">
                      <thead className="bg-gray-50/80 text-sm font-black text-gray-700 border-b border-gray-100">
                        <tr>
                          <th className="p-4 pr-6">نوع الإجازة</th>
                          <th className="p-4">الفترة الزمنية</th>
                          <th className="p-4 text-center">المدة</th>
                          <th className="p-4">الرصيد المتبقي</th>
                          <th className="p-4 text-center">تاريخ التقديم</th>
                          <th className="p-4 text-center print:hidden">
                            الإجراء
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {reqs.map((req) => {
                          const remainingBalance = getRemainingBalance(req);
                          const insufficient = hasInsufficientBalance(req);
                          const isLoading =
                            actionLoading.requestId === req._id;

                          return (
                            <tr
                              key={req._id}
                              className="transition hover:bg-slate-50/70"
                            >
                              <td className="p-4 pr-6 font-bold text-gray-800">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span
                                    className={`rounded-full px-3 py-1.5 text-sm font-extrabold ${getLeaveTypeBadgeClass(
                                      req.leaveType,
                                    )}`}
                                  >
                                    {translateLeaveType(req.leaveType)}
                                  </span>
                                  {req.balanceYear && req.balanceYear !== new Date().getFullYear() && (
                                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                                      رصيد {req.balanceYear}
                                    </span>
                                  )}
                                  {hasReason(req) && (
                                    <button
                                      type="button"
                                      onClick={() => openReasonModal(req)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:bg-slate-200 print:hidden"
                                    >
                                      <FileText size={14} />
                                      عرض الملاحظة
                                    </button>
                                  )}
                                </div>
                              </td>

                              <td className="p-4 text-base text-gray-800">
                                <span className="font-extrabold">
                                  {formatDate(req.startDate)}
                                </span>
                                <span className="mx-2 text-sm font-medium text-gray-500">
                                  إلى
                                </span>
                                <span className="font-extrabold">
                                  {formatDate(req.endDate)}
                                </span>
                              </td>

                              <td className="p-4 text-center text-base font-black text-indigo-700">
                                {req.duration} يوم
                              </td>

                              <td className="p-4">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-extrabold ${
                                    insufficient
                                      ? "bg-red-100 text-red-700"
                                      : "bg-gray-100 text-gray-800"
                                  }`}
                                >
                                  {insufficient && <AlertTriangle size={14} />}
                                  {remainingBalance} أيام
                                </span>
                              </td>

                              <td className="p-4 text-center">
                                <div className="text-sm font-bold text-gray-800">
                                  {formatDate(req.createdAt)}
                                </div>
                                <div
                                  className="mt-0.5 text-xs text-gray-500"
                                  dir="ltr"
                                >
                                  {formatTime(req.createdAt)}
                                </div>
                              </td>

                              <td className="p-4 text-center print:hidden">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    onClick={() =>
                                      openConfirmModal(req, "approve")
                                    }
                                    disabled={isLoading}
                                    className="flex items-center gap-1.5 rounded-xl bg-green-500 px-4 py-2 text-sm font-black text-white shadow-sm transition hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <CheckCircle size={16} />
                                    {isLoading &&
                                    actionLoading.action === "approve"
                                      ? "جاري..."
                                      : "قبول"}
                                  </button>

                                  <button
                                    onClick={() =>
                                      openConfirmModal(req, "reject")
                                    }
                                    disabled={isLoading}
                                    className="flex items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2 text-sm font-black text-white shadow-sm transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <XCircle size={16} />
                                    {isLoading &&
                                    actionLoading.action === "reject"
                                      ? "جاري..."
                                      : "رفض"}
                                  </button>

                                  <button
                                    onClick={() => openEditModal(req)}
                                    disabled={isLoading}
                                    title="تعديل تواريخ الإجازة"
                                    className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-sm font-black text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <Edit2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          ) : pendingRequests.length > 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center text-gray-400 shadow-sm">
              <Search size={44} className="mx-auto mb-3 text-gray-300" />
              لا توجد طلبات معلقة تطابق "{searchTerm}"
            </div>
          ) : (
            <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center text-gray-400 shadow-sm">
              <ShieldCheck size={48} className="mx-auto mb-3 text-gray-300" />
              لا يوجد أي طلبات معلقة حالياً، كل شيء على ما يرام!
            </div>
          )}
        </div>

        {reasonModal.isOpen && (
          <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/50 p-4 print:hidden">
            <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="border-b border-slate-100 bg-slate-50 px-6 py-5">
                <div className="flex items-center gap-2 text-slate-800">
                  <FileText size={18} className="text-blue-600" />
                  <h3 className="text-lg font-black">ملاحظة الموظف</h3>
                </div>

                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <div>
                    <span className="font-bold">الموظف:</span>{" "}
                    {reasonModal.employeeName}
                  </div>
                  <div>
                    <span className="font-bold">نوع الإجازة:</span>{" "}
                    {reasonModal.leaveTypeLabel}
                  </div>
                </div>
              </div>

              <div className="px-6 py-5">
                <div className="whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-700">
                  {reasonModal.reason}
                </div>
              </div>

              <div className="border-t border-slate-100 px-6 py-4">
                <button
                  onClick={closeReasonModal}
                  className="w-full rounded-xl bg-slate-100 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        )}

        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 print:hidden">
            <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div
                className={`px-6 py-5 ${
                  confirmModal.action === "approve"
                    ? "border-b border-green-100 bg-green-50"
                    : "border-b border-red-100 bg-red-50"
                }`}
              >
                <h3
                  className={`text-lg font-black ${
                    confirmModal.action === "approve"
                      ? "text-green-700"
                      : "text-red-700"
                  }`}
                >
                  {confirmModal.action === "approve"
                    ? "تأكيد قبول الطلب"
                    : "تأكيد رفض الطلب"}
                </h3>

                <p className="mt-2 text-sm leading-7 text-gray-600">
                  هل أنت متأكد أنك تريد{" "}
                  <span className="font-black text-gray-800">
                    {confirmModal.action === "approve" ? "قبول" : "رفض"}
                  </span>{" "}
                  طلب الإجازة الخاص بالموظف{" "}
                  <span className="font-black text-gray-800">
                    {confirmModal.employeeName}
                  </span>
                  ؟
                </p>

                <div className="mt-4 space-y-2 rounded-xl bg-white/70 p-4">
                  <div className="text-sm text-gray-700">
                    <span className="font-bold">نوع الإجازة:</span>{" "}
                    {confirmModal.leaveTypeLabel}
                  </div>
                  <div className="text-sm text-gray-700">
                    <span className="font-bold">المدة:</span>{" "}
                    {confirmModal.duration} يوم
                  </div>
                </div>
              </div>

              <div className="flex gap-3 px-6 py-4">
                <button
                  onClick={closeConfirmModal}
                  disabled={isConfirmLoading}
                  className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  إلغاء
                </button>

                <button
                  onClick={handleConfirmAction}
                  disabled={isConfirmLoading}
                  className={`flex-1 rounded-xl py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    confirmModal.action === "approve"
                      ? "bg-green-600 hover:bg-green-700"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {isConfirmLoading
                    ? "جاري التنفيذ..."
                    : confirmModal.action === "approve"
                      ? "نعم، قبول الطلب"
                      : "نعم، رفض الطلب"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* مودال التعديل */}
        {editModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
              onClick={closeEditModal}
            ></div>
            <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="bg-amber-500 p-6 text-center text-white">
                <Edit2 size={48} className="mx-auto mb-3 opacity-90" />
                <h3 className="text-xl font-black">تعديل تواريخ الإجازة</h3>
                <p className="mt-1 text-amber-100 opacity-90 font-bold">
                  {editModal.employeeName} ({editModal.leaveTypeLabel})
                </p>
              </div>

              <form onSubmit={handleEditSubmit} className="p-6">
                <div className="mb-4">
                  <label className="mb-2 block text-sm font-bold text-gray-700">تاريخ البداية الجديد</label>
                  <div className="relative">
                    <input
                      type="date"
                      required
                      value={editModal.startDate}
                      onChange={(e) => setEditModal({...editModal, startDate: e.target.value})}
                      className="w-full rounded-xl border border-gray-200 py-3 px-4 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                    />
                    {!editModal.startDate && (
                      <div className="absolute top-[2px] right-[2px] bottom-[2px] left-12 bg-white flex items-center px-3 text-gray-400 pointer-events-none rounded-xl">
                        بداية التاريخ
                      </div>
                    )}
                  </div>
                </div>
                <div className="mb-6">
                  <label className="mb-2 block text-sm font-bold text-gray-700">تاريخ النهاية الجديد</label>
                  <div className="relative">
                    <input
                      type="date"
                      required
                      value={editModal.endDate}
                      onChange={(e) => setEditModal({...editModal, endDate: e.target.value})}
                      className="w-full rounded-xl border border-gray-200 py-3 px-4 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                    />
                    {!editModal.endDate && (
                      <div className="absolute top-[2px] right-[2px] bottom-[2px] left-12 bg-white flex items-center px-3 text-gray-400 pointer-events-none rounded-xl">
                        نهاية التاريخ
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={closeEditModal}
                    disabled={isEditing}
                    className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-200 disabled:opacity-60"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isEditing}
                    className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-white transition hover:bg-amber-600 disabled:opacity-60"
                  >
                    {isEditing ? "جاري الحفظ..." : "حفظ التعديلات"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* مودال تسجيل إجازة نيابة عن موظف */}
        {addLeaveModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
              onClick={() => setAddLeaveModal({ ...addLeaveModal, isOpen: false })}
            ></div>
            <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="bg-teal-600 p-6 text-center text-white">
                <CheckCircle size={48} className="mx-auto mb-3 opacity-90" />
                <h3 className="text-xl font-black">تسجيل إجازة لموظف</h3>
                <p className="mt-1 text-teal-100 opacity-90 font-bold">
                  سيتم تسجيل الإجازة كـ (مقبولة) وخصمها من الرصيد مباشرة
                </p>
              </div>

              <form onSubmit={handleAddLeaveSubmit} className="p-6">
                <div className="mb-4">
                  <label className="mb-2 block text-sm font-bold text-gray-700">الموظف</label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => { setEmployeeDropdownOpen(!employeeDropdownOpen); setEmployeeSearch(""); }}
                      className="w-full flex items-center justify-between rounded-xl border border-gray-200 py-3 px-4 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 bg-white text-right"
                    >
                      {addLeaveModal.employeeId ? (
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-teal-600 flex items-center justify-center text-white" style={{fontSize: '13px', fontWeight: 'bold'}}>
                            {(employees.find(e => e._id === addLeaveModal.employeeId)?.name || '')[0]}
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-gray-800 text-sm">{employees.find(e => e._id === addLeaveModal.employeeId)?.name}</div>
                            <div className="text-xs text-gray-400">{employees.find(e => e._id === addLeaveModal.employeeId)?.employeeCode}</div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-sm">ابحث عن موظف أو اختر من القائمة...</span>
                      )}
                      <ChevronDown size={16} className={`text-gray-400 transition-transform ${employeeDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {employeeDropdownOpen && (
                      <div className="absolute z-50 mt-1 w-full rounded-xl border border-gray-100 bg-white shadow-xl overflow-hidden">
                        <div className="p-2 border-b border-gray-100">
                          <div className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2">
                            <Search size={14} className="text-gray-400 shrink-0" />
                            <input
                              type="text"
                              autoFocus
                              value={employeeSearch}
                              onChange={(e) => setEmployeeSearch(e.target.value)}
                              placeholder="ابحث بالاسم أو الكود..."
                              className="bg-transparent outline-none text-sm text-gray-700 w-full placeholder-gray-400"
                            />
                          </div>
                        </div>
                        <div className="max-h-52 overflow-y-auto">
                          {employees
                            .filter(emp =>
                              emp.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
                              emp.employeeCode.toLowerCase().includes(employeeSearch.toLowerCase())
                            )
                            .map((emp) => (
                              <button
                                key={emp._id}
                                type="button"
                                onClick={() => {
                                  setAddLeaveModal({ ...addLeaveModal, employeeId: emp._id });
                                  setEmployeeDropdownOpen(false);
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-teal-50 transition text-right ${
                                  addLeaveModal.employeeId === emp._id ? 'bg-teal-50' : ''
                                }`}
                              >
                                <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-teal-500 to-teal-700 flex items-center justify-center text-white font-bold text-sm shadow">
                                  {emp.name[0]}
                                </div>
                                <div className="flex-1 text-right">
                                  <div className="font-bold text-gray-800 text-sm">{emp.name}</div>
                                  <div className="text-xs text-gray-400 mt-0.5">كود: {emp.employeeCode}</div>
                                </div>
                                {addLeaveModal.employeeId === emp._id && (
                                  <CheckCircle size={16} className="text-teal-600 shrink-0" />
                                )}
                              </button>
                            ))
                          }
                          {employees.filter(emp =>
                            emp.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
                            emp.employeeCode.toLowerCase().includes(employeeSearch.toLowerCase())
                          ).length === 0 && (
                            <div className="py-6 text-center text-sm text-gray-400">لا توجد نتائج</div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  {/* hidden required input for validation */}
                  <input
                    type="text"
                    required
                    readOnly
                    value={addLeaveModal.employeeId}
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                  />
                </div>

                <div className="mb-4 grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-gray-700">نوع الإجازة</label>
                    <div className="flex flex-col gap-2">
                      {[
                        { value: "annual", label: "اعتيادي", emoji: "📅", color: "#4f46e5", bg: "#eef2ff", border: "#c7d2fe" },
                        { value: "casual", label: "عارضة",   emoji: "⚡", color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
                        { value: "compensation", label: "بدل أعياد", emoji: "🎉", color: "#0d9488", bg: "#f0fdfa", border: "#99f6e4" },
                      ].map((type) => (
                        <button
                          key={type.value}
                          type="button"
                          onClick={() => setAddLeaveModal({ ...addLeaveModal, leaveType: type.value })}
                          style={{
                            border: `2px solid ${addLeaveModal.leaveType === type.value ? type.color : '#e5e7eb'}`,
                            background: addLeaveModal.leaveType === type.value ? type.bg : '#fff',
                            color: addLeaveModal.leaveType === type.value ? type.color : '#6b7280',
                            borderRadius: '12px',
                            padding: '10px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            fontWeight: addLeaveModal.leaveType === type.value ? '700' : '500',
                            fontSize: '14px',
                            transition: 'all 0.15s',
                            width: '100%',
                            cursor: 'pointer',
                            textAlign: 'right',
                          }}
                        >
                          <span style={{ fontSize: '18px' }}>{type.emoji}</span>
                          {type.label}
                          {addLeaveModal.leaveType === type.value && (
                            <span style={{ marginRight: 'auto', fontSize: '16px' }}>✓</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-bold text-gray-700">مدة الإجازة (تلقائي)</label>
                    <div
                      className={`flex h-[156px] flex-col items-center justify-center rounded-xl border-2 px-3 text-center transition ${
                        isAddLeaveDateRangeInvalid
                          ? "border-red-300 bg-red-50 text-red-700"
                          : calculatedAddLeaveDays > 0
                          ? "border-teal-300 bg-teal-50 text-teal-800"
                          : "border-dashed border-gray-200 bg-gray-50 text-gray-400"
                      }`}
                    >
                      {isAddLeaveDateRangeInvalid ? (
                        <>
                          <span className="text-2xl font-black">!</span>
                          <span className="mt-1 text-xs font-bold leading-5">
                            تاريخ النهاية قبل البداية
                          </span>
                        </>
                      ) : calculatedAddLeaveDays > 0 ? (
                        <>
                          <span className="text-4xl font-black leading-none">
                            {calculatedAddLeaveDays}
                          </span>
                          <span className="mt-1.5 text-sm font-bold">
                            {calculatedAddLeaveDays >= 3 && calculatedAddLeaveDays <= 10
                              ? "أيام"
                              : "يوم"}
                          </span>
                          <span className="mt-1 text-[11px] font-medium text-teal-600">
                            محسوبة تلقائياً
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-2xl font-black">—</span>
                          <span className="mt-1 text-xs font-medium leading-5">
                            اختر تاريخ البداية والنهاية
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mb-4 grid grid-cols-2 gap-3">
                  {[
                    { key: "startDate", sublabel: "تاريخ البداية", color: "#4f46e5", lightBg: "#eef2ff", val: addLeaveModal.startDate, ref: startDateRef },
                    { key: "endDate",   sublabel: "تاريخ النهاية", color: "#0d9488", lightBg: "#f0fdfa", val: addLeaveModal.endDate, ref: endDateRef },
                  ].map((field) => (
                    <div key={field.key} style={{ position: "relative" }}>
                      {/* Hidden native date input */}
                      <input
                        ref={field.ref}
                        type="date"
                        required
                        min={field.key === "endDate" && addLeaveModal.startDate ? addLeaveModal.startDate : undefined}
                        value={field.val}
                        onChange={(e) => setAddLeaveModal({ ...addLeaveModal, [field.key]: e.target.value })}
                        style={{
                          position: "absolute",
                          opacity: 0,
                          width: 0,
                          height: 0,
                          pointerEvents: "none",
                        }}
                      />
                      {/* Custom display card — clickable */}
                      <div
                        onClick={() => {
                          try { field.ref.current?.showPicker(); }
                          catch { field.ref.current?.click(); }
                        }}
                        style={{
                          border: `2px solid ${field.val ? field.color : "#e5e7eb"}`,
                          borderRadius: "14px",
                          overflow: "hidden",
                          cursor: "pointer",
                          background: field.val ? field.lightBg : "#fff",
                          userSelect: "none",
                        }}
                      >
                        {/* Header bar */}
                        <div style={{
                          background: field.val ? field.color : "#f3f4f6",
                          padding: "6px 12px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                            stroke={field.val ? "#fff" : "#9ca3af"}
                            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                            <line x1="16" y1="2" x2="16" y2="6"/>
                            <line x1="8" y1="2" x2="8" y2="6"/>
                            <line x1="3" y1="10" x2="21" y2="10"/>
                          </svg>
                          <span style={{ fontSize: "11px", fontWeight: "700", color: field.val ? "#fff" : "#9ca3af" }}>
                            {field.sublabel}
                          </span>
                        </div>
                        {/* Value display */}
                        <div style={{ padding: "8px 12px 10px", minHeight: "38px", display: "flex", alignItems: "center" }}>
                          {field.val ? (
                            <span style={{ fontWeight: "700", color: field.color, fontSize: "14px" }}>
                              {new Date(field.val).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" })}
                            </span>
                          ) : (
                            <span style={{ color: "#9ca3af", fontSize: "13px", display: "flex", alignItems: "center", gap: "4px" }}>
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                              </svg>
                              اضغط للاختيار
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mb-4">
                  <label className="mb-2 block text-sm font-bold text-gray-700">السبب (اختياري)</label>
                  <input
                    type="text"
                    value={addLeaveModal.reason}
                    onChange={(e) => setAddLeaveModal({ ...addLeaveModal, reason: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 py-3 px-4 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                {addLeaveModal.employeeId && addLeaveModal.startDate && (() => {
                  const emp = employees.find((e) => e._id === addLeaveModal.employeeId);
                  const startYear = Number(String(addLeaveModal.startDate).split("-")[0]);
                  const endYear = addLeaveModal.endDate
                    ? Number(String(addLeaveModal.endDate).split("-")[0])
                    : startYear;
                  if (!emp || !startYear) return null;
                  const yearsToShow = endYear > startYear ? [startYear, endYear] : [startYear];
                  return (
                    <div className="mb-5 space-y-1.5 rounded-xl border border-teal-100 bg-teal-50/60 p-3 text-xs font-bold text-teal-900">
                      {yearsToShow.map((y) => {
                        const bal = getEmployeeYearBalance(emp, y);
                        if (!bal) return null;
                        return (
                          <div key={y} className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-teal-700">الرصيد المتاح لعام {y}:</span>
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-blue-100 px-2 py-0.5 text-blue-800">
                                اعتيادي: {bal.annual ?? 0}
                              </span>
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-800">
                                عارضة: {bal.casual ?? 0}
                              </span>
                              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800">
                                بدل أعياد: {bal.compensation ?? 0}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setAddLeaveModal({ ...addLeaveModal, isOpen: false })}
                    disabled={addLeaveModal.loading}
                    className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-200 disabled:opacity-60"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={addLeaveModal.loading || isAddLeaveDateRangeInvalid}
                    className="flex-1 rounded-xl bg-teal-600 py-3 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-60"
                  >
                    {addLeaveModal.loading ? "جاري التسجيل..." : "تسجيل الإجازة"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminDashboard;
