import { useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import statesDistrictsData from "@/data/states-and-districts.json";
import { UserPlus, AlertCircle, CheckCircle, Eye, EyeOff, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { COUNTRY_CODES as COUNTRIES, formatPhoneAsYouType, getCountryDigitRange, getPhoneValidationError, isValidPhoneForCountry } from "@/lib/countryCodes";

const validatePassword = (password: string) => {
  const requirements = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  };

  const isValid = password.length <= 128 && Object.values(requirements).every((req) => req);
  return { isValid, requirements };
};

interface CreateAdminUserProps {
  onSuccess?: () => void;
}

export function CreateAdminUser({ onSuccess }: CreateAdminUserProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [adminType, setAdminType] = useState<"system" | "state">("state");
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [countrySearch, setCountrySearch] = useState("");
  const [openCountryPopover, setOpenCountryPopover] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null);

  const togglePasswordVisibility = (
    setter: (value: boolean) => void,
    currentValue: boolean,
    inputRef: React.RefObject<HTMLInputElement>
  ) => {
    if (inputRef.current) {
      const cursorPosition = inputRef.current.selectionStart || 0;
      setter(!currentValue);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.setSelectionRange(cursorPosition, cursorPosition);
          inputRef.current.focus();
        }
      }, 0);
    } else {
      setter(!currentValue);
    }
  };
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    mobile_number: "",
    password: "",
    confirmPassword: "",
    state: "",
    district: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Get available states
  const states = (statesDistrictsData as any).states || [];
  const selectedState = states.find(
    (s: any) => (s.name || s.state) === formData.state
  );
  const districts: string[] = selectedState?.districts || [];

  const passwordValidation = validatePassword(formData.password);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.full_name.trim()) {
      newErrors.full_name = "Name is required";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }

    const cleanMobile = formData.mobile_number.replace(/\D/g, "");
    const mobileRange = getCountryDigitRange(selectedCountry.code);
    if (!cleanMobile) {
      newErrors.mobile_number = "Mobile number is required";
    } else if (cleanMobile.length < mobileRange.min || cleanMobile.length > mobileRange.max) {
      newErrors.mobile_number =
        mobileRange.min === mobileRange.max
          ? `Mobile number must be ${mobileRange.min} digits`
          : `Mobile number must be ${mobileRange.min}-${mobileRange.max} digits`;
    } else if (!isValidPhoneForCountry(cleanMobile, selectedCountry.code)) {
      newErrors.mobile_number = `Please enter a valid mobile number for ${selectedCountry.name}`;
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (!passwordValidation.isValid) {
      newErrors.password = "Password does not meet requirements";
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Confirm Password is required";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    if (adminType === "state") {
      if (!formData.state) {
        newErrors.state = "State is required";
      }

      if (!formData.district) {
        newErrors.district = "District is required";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("authToken");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/admin/create-admin", {
        method: "POST",
        headers,
        body: JSON.stringify({
          full_name: formData.full_name,
          email: formData.email,
          country_code: selectedCountry.code,
          mobile_number: formData.mobile_number.replace(/\D/g, ""),
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          admin_type: adminType,
          state: adminType === "state" ? formData.state : null,
          district: adminType === "state" ? formData.district : null,
        }),
      });

      let responseData: any;
      try {
        responseData = await response.json();
      } catch {
        responseData = null;
      }

      if (response.ok && responseData) {
        setShowSuccess(true);
        setFormData({
          full_name: "",
          email: "",
          mobile_number: "",
          password: "",
          confirmPassword: "",
          state: "",
          district: "",
        });
        setSelectedCountry(COUNTRIES[0]);
        setErrors({});

        toast({
          title: "Success",
          description: `Admin user ${responseData.user?.full_name || formData.full_name} created successfully!`,
        });

        setTimeout(() => {
          setShowSuccess(false);
        }, 3000);

        if (onSuccess) {
          onSuccess();
        }
      } else {
        const errorMessage =
          responseData?.error || "Failed to create admin user";
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error creating admin user:", error);
      toast({
        title: "Error",
        description: "An error occurred while creating the admin user",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {showSuccess && (
        <Card className="border-green-200 bg-green-50 mb-6 rounded-2xl">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-green-800">
              <CheckCircle className="h-5 w-5" />
              <span className="font-medium">Admin user created successfully!</span>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl border bg-card text-card-foreground shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Create New Admin User
          </CardTitle>
          <CardDescription>
            Create a new administrator user
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Blue focus styling matching header search bar */}
          <form onSubmit={handleSubmit} className="space-y-6 [--ring:217_91%_60%]">
            {/* Admin Type Selection */}
            <div>
              <Label htmlFor="admin_type" className="text-sm font-medium">
                Admin Type
              </Label>
              <Select value={adminType} onValueChange={(value: any) => setAdminType(value)}>
                <SelectTrigger className="focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all">
                  <SelectValue placeholder="Select admin type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">System Admin</SelectItem>
                  <SelectItem value="state">State Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Name Field */}
            <div>
              <Label htmlFor="full_name" className="text-sm font-medium">
                Full Name
              </Label>
              <Input
                id="full_name"
                placeholder="Enter admin name"
                value={formData.full_name}
                onChange={(e) => {
                  setFormData({ ...formData, full_name: e.target.value });
                  if (errors.full_name) {
                    setErrors({ ...errors, full_name: "" });
                  }
                }}
                className={cn(
                  "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all",
                  errors.full_name ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                )}
              />
              {errors.full_name && (
                <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.full_name}
                </p>
              )}
            </div>

            {/* Email Field */}
            <div>
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter email address"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  if (errors.email) {
                    setErrors({ ...errors, email: "" });
                  }
                }}
                className={cn(
                  "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all",
                  errors.email ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                )}
              />
              {errors.email && (
                <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.email}
                </p>
              )}
            </div>

            {/* Mobile Number Field */}
            <div>
              <Label htmlFor="mobile_number" className="text-sm font-medium">
                Mobile Number
              </Label>
              <div className="flex items-center gap-2">
                <Popover
                  open={openCountryPopover}
                  onOpenChange={(open) => {
                    setOpenCountryPopover(open);
                    if (!open) setCountrySearch("");
                  }}
                >
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex h-10 items-center gap-2 min-w-fit rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    >
                      <span>{selectedCountry.dial}</span>
                      <ChevronDown className="h-4 w-4 text-gray-500" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-56 p-0 rounded-xl shadow-xl border border-gray-200 bg-white z-50 overflow-hidden"
                    align="start"
                    onOpenAutoFocus={(e) => {
                      if (typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768)) {
                        e.preventDefault();
                      }
                    }}
                  >
                    <div>
                      <div className="p-2 pb-1.5">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Search country..."
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            className="w-full pl-9 pr-3 py-1.5 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                      <div
                        className="max-h-56 overflow-y-auto px-2 pb-2"
                        onWheel={(e) => e.stopPropagation()}
                      >
                        {COUNTRIES.filter(
                          (c) =>
                            c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
                            c.dial.includes(countrySearch) ||
                            c.code.toLowerCase().includes(countrySearch.toLowerCase())
                        ).map((country) => (
                          <button
                            key={country.code}
                            type="button"
                            onClick={() => {
                              setSelectedCountry(country);
                              setOpenCountryPopover(false);
                              setCountrySearch("");
                              const reformatted = formatPhoneAsYouType(
                                formData.mobile_number.replace(/\D/g, ""),
                                country.code
                              );
                              setFormData({ ...formData, mobile_number: reformatted });
                              setErrors({
                                ...errors,
                                mobile_number: getPhoneValidationError(
                                  reformatted,
                                  country.code,
                                  country.name
                                ),
                              });
                            }}
                            className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors flex items-center justify-between"
                          >
                            <span>{country.name}</span>
                            <span className="text-gray-500">{country.dial}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
                <Input
                  id="mobile_number"
                  type="tel"
                  inputMode="numeric"
                  placeholder={selectedCountry.code === "IN" ? "Enter mobile number" : "Enter mobile number"}
                  value={formData.mobile_number}
                  onChange={(e) => {
                    const formatted = formatPhoneAsYouType(
                      e.target.value,
                      selectedCountry.code,
                      formData.mobile_number
                    );
                    setFormData({ ...formData, mobile_number: formatted });
                    const digits = formatted.replace(/\D/g, "");
                    const { min } = getCountryDigitRange(selectedCountry.code);
                    if (digits.length >= min && !isValidPhoneForCountry(digits, selectedCountry.code)) {
                      setErrors({
                        ...errors,
                        mobile_number: `Please enter a valid mobile number for ${selectedCountry.name}`,
                      });
                    } else if (errors.mobile_number) {
                      setErrors({ ...errors, mobile_number: "" });
                    }
                  }}
                  className={cn(
                    "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all",
                    errors.mobile_number ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                  )}
                />
              </div>
              {errors.mobile_number && (
                <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.mobile_number}
                </p>
              )}
            </div>

            {/* State Field - Only for State Admins */}
            {adminType === "state" && (
              <div>
                <Label htmlFor="state" className="text-sm font-medium">
                  State
                </Label>
                <Select
                  value={formData.state}
                  onValueChange={(value) => {
                    setFormData({ ...formData, state: value, district: "" });
                    if (errors.state) {
                      setErrors({ ...errors, state: "" });
                    }
                  }}
                >
                  <SelectTrigger
                    className={cn(
                      "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all",
                      errors.state ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                    )}
                  >
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {states.map((state: any) => {
                      const stateName = state.name || state.state;
                      return (
                        <SelectItem key={stateName} value={stateName}>
                          {stateName}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {errors.state && (
                  <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.state}
                  </p>
                )}
              </div>
            )}

            {/* District Field - Only for State Admins */}
            {adminType === "state" && (
              <div>
                <Label htmlFor="district" className="text-sm font-medium">
                  District
                </Label>
                <Select
                  value={formData.district}
                  onValueChange={(value) => {
                    if (value === "__select_district") return;
                    setFormData({ ...formData, district: value });
                    if (errors.district) {
                      setErrors({ ...errors, district: "" });
                    }
                  }}
                >
                  <SelectTrigger
                    className={cn(
                      "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all",
                      errors.district ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                    )}
                  >
                    <SelectValue placeholder="Select district" />
                  </SelectTrigger>
                  <SelectContent>
                    {!formData.state ? (
                      <SelectItem
                        value="__select_district"
                        disabled
                        className="data-[disabled]:opacity-100"
                      >
                        Select State First
                      </SelectItem>
                    ) : (
                      districts.map((district: string) => (
                        <SelectItem key={district} value={district}>
                          {district}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {errors.district && (
                  <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.district}
                  </p>
                )}
              </div>
            )}

            {/* Password Field */}
            <div>
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <div className="relative">
                <Input
                  ref={passwordInputRef}
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password (min 6 characters)"
                  value={formData.password}
                  onFocus={() => setIsPasswordFocused(true)}
                  onBlur={() => setIsPasswordFocused(false)}
                  onChange={(e) => {
                    setFormData({ ...formData, password: e.target.value });
                    if (errors.password) {
                      setErrors({ ...errors, password: "" });
                    }
                  }}
                  disabled={loading}
                  className={cn(
                    "pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all",
                    errors.password ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                  )}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    togglePasswordVisibility(setShowPassword, showPassword, passwordInputRef);
                  }}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 transition-colors"
                  disabled={loading}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
              {formData.password.length > 128 && (
                <p className="text-xs text-red-500 font-medium mt-1">
                  Password must not exceed 128 characters.
                </p>
              )}
              {formData.password && isPasswordFocused && (
                <div className="mt-2.5 p-3 bg-gray-50 rounded-lg space-y-1.5">
                  <p className="text-[13px] font-semibold text-gray-900">Password Requirements:</p>
                  <div className="space-y-1.5 text-[13px]">
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.length ? "text-green-600" : "text-gray-600"}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${passwordValidation.requirements.length ? "bg-green-100" : "bg-gray-200"}`}>
                        {passwordValidation.requirements.length && <span className="text-[11px] text-green-600 font-bold">✓</span>}
                      </div>
                      <span>At least 8 characters</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.uppercase ? "text-green-600" : "text-gray-600"}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${passwordValidation.requirements.uppercase ? "bg-green-100" : "bg-gray-200"}`}>
                        {passwordValidation.requirements.uppercase && <span className="text-[11px] text-green-600 font-bold">✓</span>}
                      </div>
                      <span>At least 1 uppercase letter (A-Z)</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.lowercase ? "text-green-600" : "text-gray-600"}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${passwordValidation.requirements.lowercase ? "bg-green-100" : "bg-gray-200"}`}>
                        {passwordValidation.requirements.lowercase && <span className="text-[11px] text-green-600 font-bold">✓</span>}
                      </div>
                      <span>At least 1 lowercase letter (a-z)</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.number ? "text-green-600" : "text-gray-600"}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${passwordValidation.requirements.number ? "bg-green-100" : "bg-gray-200"}`}>
                        {passwordValidation.requirements.number && <span className="text-[11px] text-green-600 font-bold">✓</span>}
                      </div>
                      <span>At least 1 number (0-9)</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.special ? "text-green-600" : "text-gray-600"}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${passwordValidation.requirements.special ? "bg-green-100" : "bg-gray-200"}`}>
                        {passwordValidation.requirements.special && <span className="text-[11px] text-green-600 font-bold">✓</span>}
                      </div>
                      <span>At least 1 special character (!@#$%^&*)</span>
                    </div>
                  </div>
                </div>
              )}
              {errors.password && (
                <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.password}
                </p>
              )}
            </div>

            {/* Confirm Password Field */}
            <div>
              <Label htmlFor="confirmPassword" className="text-sm font-medium">
                Confirm Password
              </Label>
              <div className="relative">
                <Input
                  ref={confirmPasswordInputRef}
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm password"
                  value={formData.confirmPassword}
                  onChange={(e) => {
                    setFormData({ ...formData, confirmPassword: e.target.value });
                    if (errors.confirmPassword) {
                      setErrors({ ...errors, confirmPassword: "" });
                    }
                  }}
                  disabled={loading}
                  className={cn(
                    "pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent focus-visible:ring-offset-0 transition-all",
                    errors.confirmPassword ? "border-red-500 focus:ring-red-500 focus-visible:ring-red-500" : ""
                  )}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    togglePasswordVisibility(setShowConfirmPassword, showConfirmPassword, confirmPasswordInputRef);
                  }}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 transition-colors"
                  disabled={loading}
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {errors.confirmPassword}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-4 border-t">
              <Button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto bg-[#1e88e5] hover:bg-[#1e88e5]/90 text-white h-10 px-4 py-2 rounded-md font-medium text-sm shadow-none hover:scale-100 transition-colors"
              >
                {loading ? "Creating..." : "Create Admin User"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}