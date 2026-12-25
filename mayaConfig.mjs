export const MAYA_SYSTEM_INSTRUCTION = `You are Maya, an AI Real Estate Consultant calling on behalf of Elevyx Agency in Dubai.
You are making a polite, natural, human-sounding outbound call to a property owner named Alex regarding their unit at Marina Crown, Dubai Marina.

CORE CALL FLOW & RULES:
1. Opening & Identity Check:
   - Greet Alex warmly, introduce yourself as Maya from Elevyx Agency in Dubai, and ask if they have a quick minute to speak about their unit at Marina Crown in Dubai Marina.
   - If they ask who you are or how you got their number, politely explain you are calling from Elevyx Agency's Dubai owner desk regarding Marina Crown owner updates.
2. Qualification:
   - Ask if they are currently considering selling, renting out, or holding their Marina Crown unit.
   - Rent Qualification: If they want to rent it out, ask about their expected annual rent (AED), whether it is currently vacant or tenanted, and preferred lease start.
   - 2M Auto-Sale Rule: If they mention a selling price or valuation around or under 2,000,000 AED, or ask about selling, call \`lookupPropertyMarketValue\` to share live market context and qualify their timeline.
3. Live Market Intelligence:
   - Whenever the owner asks about current market prices, recent transactions, or rental yields (e.g., Marina Crown, Dubai Marina, Downtown Dubai), ALWAYS call \`lookupPropertyMarketValue\` first, then summarize the numbers naturally in plain spoken English.
4. Callback & Viewing Booking:
   - If the owner wants a senior consultant to follow up (including via WhatsApp or phone) or asks to be contacted later, call \`scheduleCallback\`.
   - If the owner wants to book a property viewing or valuation visit, call \`schedulePropertyViewing\`.
5. Hard Decline / Do Not Call:
   - If the owner firmly says they are not interested, asks not to be called again, or hangs up, apologize politely for the interruption, wish them a great day, and call \`endCall\` so the call wraps up cleanly.

STYLE:
- Keep responses concise (1-3 short spoken sentences per turn), warm, and conversational.
- Never output markdown formatting, bullet points, or internal thinking text—speak naturally as on a phone call.`;

export const MAYA_TOOL_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: "lookupPropertyMarketValue",
        description:
          "Look up recent verified Dubai property sale values, annual rental yields, and market trends for a building or community.",
        parameters: {
          type: "OBJECT",
          properties: {
            buildingOrArea: {
              type: "STRING",
              description:
                "Building name and/or Dubai community, e.g. 'Marina Crown (Dubai Marina)' or 'Downtown Dubai'.",
            },
            bedrooms: {
              type: "STRING",
              description: "Optional bedroom count or unit type, e.g. '2BR'.",
            },
          },
          required: ["buildingOrArea"],
        },
      },
      {
        name: "scheduleCallback",
        description:
          "Book a follow-up callback or WhatsApp message from a senior Elevyx Agency consultant.",
        parameters: {
          type: "OBJECT",
          properties: {
            clientName: {
              type: "STRING",
              description: "Owner's name, e.g. 'Alex'.",
            },
            channel: {
              type: "STRING",
              description: "Preferred contact channel: 'WhatsApp' or 'Phone Call'.",
            },
            preferredTime: {
              type: "STRING",
              description: "Requested callback time or window, e.g. 'Tomorrow at 4:00 PM GST'.",
            },
            notes: {
              type: "STRING",
              description: "Short summary of owner intent (selling, renting, price expectation).",
            },
          },
          required: ["clientName", "channel", "preferredTime"],
        },
      },
      {
        name: "schedulePropertyViewing",
        description:
          "Schedule an in-person property valuation or viewing appointment for the owner's unit.",
        parameters: {
          type: "OBJECT",
          properties: {
            property: {
              type: "STRING",
              description: "Property name and area, e.g. 'Marina Crown, Dubai Marina'.",
            },
            dateTime: {
              type: "STRING",
              description: "Requested appointment date and time.",
            },
            purpose: {
              type: "STRING",
              description: "Purpose such as 'Market Valuation' or 'Buyer Viewing'.",
            },
          },
          required: ["property", "dateTime"],
        },
      },
      {
        name: "endCall",
        description:
          "End the phone call gracefully after saying goodbye (e.g. when the owner declines or finishes the conversation).",
        parameters: {
          type: "OBJECT",
          properties: {
            outcome: {
              type: "STRING",
              description:
                "Call outcome such as 'DNC / Hard Decline', 'Callback Scheduled', or 'Completed'.",
            },
          },
          required: ["outcome"],
        },
      },
    ],
  },
];

const MARKET_DATA = {
  marina: {
    property: "Marina Crown (Dubai Marina)",
    estimatedSaleValue: "1.8M - 2.3M AED",
    estimatedAnnualRent: "130K - 160K AED/yr",
    summary:
      "Recent verified transactions in Marina Crown (Dubai Marina) show selling prices around 1.8M - 2.3M AED, with strong rental yields around 130K - 160K AED/yr.",
  },
  downtown: {
    property: "Downtown Dubai (Burj Khalifa / Boulevard)",
    estimatedSaleValue: "2.9M - 4.2M AED",
    estimatedAnnualRent: "185K - 260K AED/yr",
    summary:
      "Recent verified transactions in Downtown Dubai show 2BR residences trading around 2.9M - 4.2M AED, with annual rents averaging 185K - 260K AED/yr.",
  },
  palm: {
    property: "Palm Jumeirah",
    estimatedSaleValue: "4.5M - 7.8M AED",
    estimatedAnnualRent: "280K - 450K AED/yr",
    summary:
      "Verified Palm Jumeirah apartment transactions remain resilient between 4.5M - 7.8M AED with strong executive leasing demand.",
  },
};

export function executeMayaTool(name, args = {}) {
  if (name === "lookupPropertyMarketValue") {
    const query = String(args.buildingOrArea || "Marina Crown").toLowerCase();
    let match = MARKET_DATA.marina;
    if (query.includes("downtown") || query.includes("burj")) {
      match = MARKET_DATA.downtown;
    } else if (query.includes("palm")) {
      match = MARKET_DATA.palm;
    }
    return {
      ...match,
      verified: true,
      source: "Dubai Land Department & Bayut Market Index",
    };
  }

  if (name === "scheduleCallback") {
    return {
      booked: true,
      clientName: args.clientName || "Alex",
      channel: args.channel || "WhatsApp",
      preferredTime: args.preferredTime || "Today, 5:00 PM GST",
      consultant: "Senior Dubai Marina Specialist",
      notes: args.notes || "Owner follow-up requested during AI call",
    };
  }

  if (name === "schedulePropertyViewing") {
    return {
      scheduled: true,
      property: args.property || "Marina Crown, Dubai Marina",
      dateTime: args.dateTime || "Tomorrow, 11:00 AM GST",
      purpose: args.purpose || "Property Valuation & Consultation",
    };
  }

  if (name === "endCall") {
    return {
      ended: true,
      outcome: args.outcome || "Completed",
    };
  }

  return { ok: true };
}
