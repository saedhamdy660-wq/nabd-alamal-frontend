import { Geolocation } from "@capacitor/geolocation";

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  "/api";


async function request(
  path,
  options = {}
) {
  const res = await fetch(
    `${BASE_URL}${path}`,
    {
      headers: {
        "Content-Type":
          "application/json",
      },

      ...options,
    }
  );

  if (!res.ok) {
    let message =
      `Request failed: ${res.status}`;

    try {
      const data =
        await res.json();

      if (data?.error) {
        message =
          data.error;
      }
    } catch {
      // Ignore invalid JSON
    }

    throw new Error(
      message
    );
  }

  return res.json();
}

const api = {
  // ============================================================
  // Authentication
  // ============================================================

  register: (data) =>
    request(
      "/auth/register",
      {
        method: "POST",

        body: JSON.stringify(
          data
        ),
      }
    ),

  login: (data) =>
    request(
      "/auth/login",
      {
        method: "POST",

        body: JSON.stringify(
          data
        ),
      }
    ),

  googleLogin: (
    credential
  ) =>
    request(
      "/auth/google",
      {
        method: "POST",

        body: JSON.stringify({
          credential,
        }),
      }
    ),

  // ============================================================
  // Blood Requests
  // ============================================================

  getBloodRequests: () =>
    request(
      "/blood/requests"
    ),

  getBloodRequest: (id) =>
    request(
      `/blood/requests/${id}`
    ),

  getNearbyDonors: ({
    bloodType = "",
    userId = "",
    lat = "",
    lng = "",
  } = {}) => {
    const params =
      new URLSearchParams();

    if (bloodType) {
      params.set(
        "bloodType",
        bloodType
      );
    }

    if (userId) {
      params.set(
        "userId",
        userId
      );
    }

    if (
      lat !== "" &&
      lat !== null &&
      lat !== undefined
    ) {
      params.set(
        "lat",
        lat
      );
    }

    if (
      lng !== "" &&
      lng !== null &&
      lng !== undefined
    ) {
      params.set(
        "lng",
        lng
      );
    }

    const query =
      params.toString();

    return request(
      `/blood/donors/nearby${
        query
          ? `?${query}`
          : ""
      }`
    );
  },

  getDonor: (id) =>
    request(
      `/blood/donors/${id}`
    ),

  // ============================================================
  // إرسال طلب تبرع مباشر لمتبرع
  // ============================================================

  createDonationRequest: (
    requesterId,
    donorId,
    hospitalId
  ) =>
    request(
      "/blood/donation-requests",
      {
        method: "POST",

        body: JSON.stringify({
          requesterId,
          donorId,
          hospitalId,
        }),
      }
    ),

  respondToDonationRequest: (
    id,
    donorId,
    action
  ) =>
    request(
      `/blood/donation-requests/${id}/respond`,
      {
        method: "POST",

        body: JSON.stringify({
          donorId,
          action,
        }),
      }
    ),

  updateDonationProgress: (
    id,
    donorId,
    stage
  ) =>
    request(
      `/blood/donation-requests/${id}/progress`,
      {
        method: "POST",

        body: JSON.stringify({
          donorId,
          stage,
        }),
      }
    ),

  respondToRequest: (id) =>
    request(
      `/blood/requests/${id}/respond`,
      {
        method: "POST",
      }
    ),

  // ============================================================
  // Hospitals
  // ============================================================

  getHospitals: () =>
    request(
      "/blood/hospitals"
    ),

  // ============================================================
  // Blood Centers
  // ============================================================

  getBloodCenters: () =>
    request(
      "/blood/centers"
    ),

  getNearbyBloodCenters: ({
    lat = "",
    lng = "",
  } = {}) => {
    const params =
      new URLSearchParams();

    if (
      lat !== "" &&
      lat !== null &&
      lat !== undefined
    ) {
      params.set(
        "lat",
        lat
      );
    }

    if (
      lng !== "" &&
      lng !== null &&
      lng !== undefined
    ) {
      params.set(
        "lng",
        lng
      );
    }

    const query =
      params.toString();

    return request(
      `/blood/centers/nearby${
        query
          ? `?${query}`
          : ""
      }`
    );
  },

  getBloodCenter: (id) =>
    request(
      `/blood/centers/${id}`
    ),

  // ============================================================
  // Blood Donation Appointments
  // ============================================================

  createBloodDonationAppointment: (
    centerId,
    userId,
    appointmentDate,
    appointmentTime,
    donationType
  ) =>
    request(
      `/blood/centers/${centerId}/appointments`,
      {
        method: "POST",

        body: JSON.stringify({
          userId,
          appointmentDate,
          appointmentTime,
          donationType,
        }),
      }
    ),

  getBloodDonationAppointments: (
    userId
  ) =>
    request(
      `/blood/appointments?userId=${encodeURIComponent(
        userId
      )}`
    ),

  getBloodDonationAppointment: (
    id,
    userId
  ) =>
    request(
      `/blood/appointments/${id}?userId=${encodeURIComponent(
        userId
      )}`
    ),

  cancelBloodDonationAppointment: (
    id,
    userId
  ) =>
    request(
      `/blood/appointments/${id}/cancel`,
      {
        method: "POST",

        body: JSON.stringify({
          userId,
        }),
      }
    ),

  // ============================================================
  // Blood Bank Requests
  // ============================================================

  createBloodBankRequest: (
    userId,
    centerId,
    bloodType,
    units,
    urgency,
    neededDate,
    notes
  ) =>
    request(
      "/blood/blood-bank-requests",
      {
        method: "POST",

        body: JSON.stringify({
          userId,
          centerId,
          bloodType,
          units,
          urgency,
          neededDate,
          notes,
        }),
      }
    ),

  getBloodBankRequests: (
    userId
  ) =>
    request(
      `/blood/blood-bank-requests?userId=${encodeURIComponent(
        userId
      )}`
    ),

  getBloodBankRequest: (
    id,
    userId
  ) =>
    request(
      `/blood/blood-bank-requests/${id}?userId=${encodeURIComponent(
        userId
      )}`
    ),

  cancelBloodBankRequest: (
    id,
    userId
  ) =>
    request(
      `/blood/blood-bank-requests/${id}/cancel`,
      {
        method: "POST",

        body: JSON.stringify({
          userId,
        }),
      }
    ),

  // ============================================================
  // Medicines
  // ============================================================

  getMedicines: (q) =>
    request(
      `/medicines${
        q
          ? `?q=${encodeURIComponent(
              q
            )}`
          : ""
      }`
    ),

  getMedicine: (id) =>
    request(
      `/medicines/${id}`
    ),

  requestMedicine: (
    id,
    userId
  ) =>
    request(
      `/medicines/${id}/request`,
      {
        method: "POST",

        body: JSON.stringify({
          userId,
        }),
      }
    ),

  cancelMedicineRequest: (
    id,
    userId
  ) =>
    request(
      `/medicines/${id}/request`,
      {
        method: "DELETE",

        body: JSON.stringify({
          userId,
        }),
      }
    ),

  getPharmacies: () =>
    request(
      "/medicines/partners/pharmacies"
    ),

  // ============================================================
  // Medical Entities
  // ============================================================

  getMedicalEntities: () =>
    request(
      "/medical/entities"
    ),

  getMedicalHospitals: () =>
    request(
      "/medical/entities/hospitals"
    ),

  getMedicalPharmacies: () =>
    request(
      "/medical/entities/pharmacies"
    ),

  getMedicalBloodCenters: () =>
    request(
      "/medical/entities/blood-centers"
    ),

  // ============================================================
  // Medical Join Requests
  // ============================================================

  createMedicalJoinRequest: (
    data
  ) =>
    request(
      "/medical/join-requests",
      {
        method: "POST",

        body: JSON.stringify(
          data
        ),
      }
    ),

  getMedicalJoinRequests: ({
    status = "",
    type = "",
  } = {}) => {
    const params =
      new URLSearchParams();

    if (status) {
      params.set(
        "status",
        status
      );
    }

    if (type) {
      params.set(
        "type",
        type
      );
    }

    const query =
      params.toString();

    return request(
      `/medical/join-requests${
        query
          ? `?${query}`
          : ""
      }`
    );
  },

  getMedicalJoinRequest: (
    id
  ) =>
    request(
      `/medical/join-requests/${id}`
    ),

  approveMedicalJoinRequest: (
    id
  ) =>
    request(
      `/medical/join-requests/${id}/approve`,
      {
        method: "POST",
      }
    ),

  rejectMedicalJoinRequest: (
    id,
    rejectionReason = ""
  ) =>
    request(
      `/medical/join-requests/${id}/reject`,
      {
        method: "POST",

        body: JSON.stringify({
          rejectionReason,
        }),
      }
    ),

  // ============================================================
  // Medical Entity Requests
  // ============================================================

  getMedicalEntityRequests: (
    entityType,
    entityId
  ) =>
    request(
      `/medical/${entityType}/${entityId}/requests`
    ),

  getMedicalEntityRequest: (
    entityType,
    entityId,
    requestId
  ) =>
    request(
      `/medical/${entityType}/${entityId}/requests/${requestId}`
    ),

  updateMedicalRequestStatus: (
    entityType,
    entityId,
    requestId,
    status
  ) =>
    request(
      `/medical/${entityType}/${entityId}/requests/${requestId}/status`,
      {
        method: "POST",

        body: JSON.stringify({
          status,
        }),
      }
    ),

  // ============================================================
  // Notifications
  // ============================================================

  getNotifications: (
    userId = ""
  ) => {
    const query = userId
      ? `?userId=${encodeURIComponent(
          userId
        )}`
      : "";

    return request(
      `/notifications${query}`
    );
  },

  // ============================================================
  // User
  // ============================================================

  getUser: (email) =>
    request(
      `/users/me${
        email
          ? `?email=${encodeURIComponent(
              email
            )}`
          : ""
      }`
    ),

  // ============================================================
  // My Requests
  // ============================================================

  getMyRequests: (
    userId = ""
  ) => {
    const query = userId
      ? `?userId=${encodeURIComponent(
          userId
        )}`
      : "";

    return request(
      `/users/me/requests${query}`
    );
  },

  // ============================================================
  // User Location
  // ============================================================

  updateUserLocation: (
    id,
    lat,
    lng
  ) =>
    request(
      `/users/${id}/location`,
      {
        method: "PUT",

        body: JSON.stringify({
          lat,
          lng,
        }),
      }
    ),

  // ============================================================
  // Avatar
  // ============================================================

  saveAvatar: (
    id,
    avatar
  ) =>
    request(
      `/users/${id}/avatar`,
      {
        method: "POST",

        body: JSON.stringify({
          avatar,
        }),
      }
    ),

  // ============================================================
  // Chat
  // ============================================================

  sendChatMessage: async (
    message,
    userId = ""
  ) => {
    const res = await fetch(
      "/api/chat",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          message,
          userId,
        }),
      }
    );

    const data = await res
      .json()
      .catch(() => ({}));

    if (!res.ok) {
      throw new Error(
        data?.error ||
          `Request failed: ${res.status}`
      );
    }

    return data;
  },
};

export default api;

export { api };

// ============================================================
// Current Location - Capacitor
// ============================================================

export async function getCurrentLocation() {
  try {
    // فحص صلاحية الموقع الحالية
    let permissions =
      await Geolocation.checkPermissions();

    // لو الصلاحية غير مسموح بها، نطلبها
    if (
      permissions.location !== "granted"
    ) {
      permissions =
        await Geolocation.requestPermissions();
    }

    // التأكد من أن المستخدم سمح بالموقع
    if (
      permissions.location !== "granted"
    ) {
      throw new Error(
        "Location permission denied"
      );
    }

    // الحصول على الموقع الحالي
    const position =
      await Geolocation.getCurrentPosition(
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );

    return {
      lat:
        position.coords.latitude,

      lng:
        position.coords.longitude,

      accuracy:
        position.coords.accuracy,
    };
  } catch (error) {
    console.error(
      "Capacitor Geolocation Error:",
      error
    );

    throw error;
  }
}
