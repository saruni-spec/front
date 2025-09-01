"use server";

export const fetchAgentDetails = async (token: string) => {
  const agentData = await fetch("http://localhost:9000/agent/get-agent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const agentDataJson = await agentData.json();
  return agentDataJson;
};
