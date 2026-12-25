"use client"

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { ProfileForm }  from "./profile-form"
import { CompanyForm }  from "./company-form"
import { TemplateForm } from "./template-form"

type UserSettings = {
  name:          string
  email:         string
  company:       string | null
  address:       string | null
  phone:         string | null
  currency:      string
  logo:          string | null
  taxRate:       number | string | null
  invoicePrefix: string | null
  paymentTerms:  string | null
  bankDetails:   string | null
  invoiceFooter: string | null
}

export function SettingsClient({ user }: { user: UserSettings }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your account and invoice preferences.</p>
      </div>

      <Tabs defaultValue="profile" className="gap-0">
        <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-0 pb-0 h-auto gap-0">
          {[
            { value: "profile",  label: "Profile" },
            { value: "company",  label: "Company" },
            { value: "template", label: "Invoice Template" },
          ].map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="rounded-none border-b-2 border-transparent px-4 pb-3 pt-1 data-active:border-primary data-active:bg-transparent data-active:text-foreground data-active:shadow-none"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="profile" className="pt-6">
          <ProfileForm user={{ name: user.name, email: user.email }} />
        </TabsContent>

        <TabsContent value="company" className="pt-6">
          <CompanyForm
            user={{
              company:  user.company,
              address:  user.address,
              phone:    user.phone,
              currency: user.currency,
              logo:     user.logo,
            }}
          />
        </TabsContent>

        <TabsContent value="template" className="pt-6">
          <TemplateForm
            user={{
              taxRate:       user.taxRate,
              invoicePrefix: user.invoicePrefix,
              paymentTerms:  user.paymentTerms,
              bankDetails:   user.bankDetails,
              invoiceFooter: user.invoiceFooter,
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
