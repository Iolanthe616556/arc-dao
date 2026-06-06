"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "join", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "propose", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "desc", type: "string" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "durationHours", type: "uint256" }], outputs: [] },
  { name: "vote", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "support", type: "bool" }], outputs: [] },
  { name: "execute", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "treasury", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "shares", type: "function", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "totalShares", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "getProposal", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "title", type: "string" }, { name: "description", type: "string" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "yesVotes", type: "uint256" }, { name: "noVotes", type: "uint256" }, { name: "endTime", type: "uint256" }, { name: "executed", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "voted", type: "function", stateMutability: "view", inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], outputs: [{ type: "bool" }] },
  { name: "totalProposals", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "isMember", type: "function", stateMutability: "view", inputs: [{ name: "user", type: "address" }], outputs: [{ type: "bool" }] },
] as const;

const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"treasury"|"propose">("treasury");
  const [viewId, setViewId] = useState("0");
  const [joinAmt, setJoinAmt] = useState("10");
  const [form, setForm] = useState({ title: "", desc: "", recipient: "", amount: "5", hours: "24" });

  const { data: treasuryAmt, refetch: rTreasury } = useReadContract({ address: ADDR, abi: ABI, functionName: "treasury" });
  const { data: myShares, refetch: rShares } = useReadContract({ address: ADDR, abi: ABI, functionName: "shares", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: totalSharesAmt } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalShares" });
  const { data: isMember, refetch: rMember } = useReadContract({ address: ADDR, abi: ABI, functionName: "isMember", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalProposals" });
  const { data: proposal, refetch: rProposal } = useReadContract({ address: ADDR, abi: ABI, functionName: "getProposal", args: [BigInt(viewId || "0")] });
  const { data: hasVoted, refetch: rVoted } = useReadContract({ address: ADDR, abi: ABI, functionName: "voted", args: proposal && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!proposal && !!address } });

  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  useEffect(() => {
    if (!isSuccess) return;
    rTreasury(); rShares(); rMember(); rTotal(); rProposal(); rVoted();
    setForm({ title: "", desc: "", recipient: "", amount: "5", hours: "24" }); reset();
  }, [isSuccess]); // eslint-disable-line

  const busy = isPending || isConfirming;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const active = proposal && proposal.endTime > now;
  const passed = proposal && proposal.yesVotes > proposal.noVotes;
  const ended = proposal && proposal.endTime <= now;
  const totalVotes = proposal ? Number(proposal.yesVotes + proposal.noVotes) : 0;
  const yesPercent = totalVotes > 0 && proposal ? Math.round(Number(proposal.yesVotes) * 100 / totalVotes) : 50;
  const votingPower = totalSharesAmt && myShares && totalSharesAmt > 0n ? Math.round(Number(myShares * 100n / totalSharesAmt)) : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🏛️</span>
          <span className="font-bold text-lg">Arc DAO</span>
          <span className="text-xs bg-violet-500/20 text-violet-400 border border-violet-500/30 px-2 py-0.5 rounded-full">{treasuryAmt ? formatEther(treasuryAmt) : "0"} USDC</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-violet-400 to-purple-500 bg-clip-text text-transparent">DAO Treasury 🏛️</h1>
          <p className="text-gray-400 text-sm">Join, govern, and allocate USDC on Arc</p>
        </div>

        {busy && <div className="text-center text-sm text-violet-400 bg-violet-500/10 border border-violet-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}

        {/* Treasury + membership */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-gray-900 border border-violet-500/20 rounded-2xl p-4 text-center">
            <div className="text-xs text-gray-500 mb-1">Treasury</div>
            <div className="text-2xl font-black text-violet-400">{treasuryAmt ? formatEther(treasuryAmt) : "0"}</div>
            <div className="text-xs text-gray-600">USDC</div>
          </div>
          <div className="bg-gray-900 border border-violet-500/20 rounded-2xl p-4 text-center">
            <div className="text-xs text-gray-500 mb-1">My Voting Power</div>
            <div className="text-2xl font-black text-violet-400">{isMember ? `${votingPower}%` : "—"}</div>
            <div className="text-xs text-gray-600">{isMember ? `${myShares ? formatEther(myShares) : "0"} shares` : "Not a member"}</div>
          </div>
        </div>

        {isConnected && !isMember && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-semibold">Join the DAO</h3>
            <div className="flex gap-2">
              {["5","10","50","100"].map(v => (
                <button key={v} onClick={() => setJoinAmt(v)} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all ${joinAmt===v?"bg-violet-500 border-violet-500 text-white":"bg-gray-800 border-gray-700 text-gray-400"}`}>{v}</button>
              ))}
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "join", value: parseEther(joinAmt||"0") })} disabled={busy} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-violet-500 to-purple-500 text-white hover:opacity-90 disabled:opacity-40">
              {busy ? "Joining..." : `Join with ${joinAmt} USDC`}
            </button>
          </div>
        )}

        <div className="flex gap-2">
          {(["treasury","propose"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-violet-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t === "treasury" ? "Proposals" : "New Proposal"}</button>
          ))}
        </div>

        {tab === "propose" && isMember && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            {[["title","Title","Fund dev tooling..."],["desc","Description","We propose to..."],["recipient","Recipient Address","0x..."],["amount","Amount (USDC)","5"]].map(([k,label,ph]) => (
              <div key={k} className="space-y-1">
                <label className="text-xs text-gray-500 uppercase tracking-wider">{label}</label>
                <input value={(form as any)[k]} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} placeholder={ph} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500" />
              </div>
            ))}
            <div className="flex gap-2">
              {[["1","1h"],["24","1d"],["72","3d"],["168","7d"]].map(([h,l]) => (
                <button key={h} onClick={() => setForm(f=>({...f,hours:h}))} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all ${form.hours===h?"bg-violet-500 border-violet-500 text-white":"bg-gray-800 border-gray-700 text-gray-400"}`}>{l}</button>
              ))}
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "propose", args: [form.title, form.desc, form.recipient as `0x${string}`, parseEther(form.amount||"0"), BigInt(form.hours||"1")] })} disabled={busy||!form.title||!form.recipient} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-violet-500 to-purple-500 text-white hover:opacity-90 disabled:opacity-40">
              {busy ? "Submitting..." : "Submit Proposal 🏛️"}
            </button>
          </div>
        )}

        {tab === "treasury" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input value={viewId} onChange={e => setViewId(e.target.value)} placeholder="Proposal ID" type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500" />
              <span className="text-gray-600 text-sm self-center">/ {total ? (Number(total)-1).toString() : "?"}</span>
            </div>
            {proposal && (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                <div className="flex justify-between items-start">
                  <div><h3 className="font-bold">{proposal.title}</h3><p className="text-xs text-gray-500">by {fmt(proposal.creator)}</p></div>
                  <span className={`text-xs px-2 py-1 rounded-full font-semibold ${proposal.executed?"bg-blue-500/20 text-blue-400":active?"bg-violet-500/20 text-violet-400":"bg-gray-700 text-gray-400"}`}>{proposal.executed?"Executed":active?"Active":"Ended"}</span>
                </div>
                <p className="text-sm text-gray-400">{proposal.description}</p>
                <div className="flex justify-between text-sm"><span className="text-gray-400">Send to {fmt(proposal.recipient)}</span><span className="font-bold text-violet-400">{formatEther(proposal.amount)} USDC</span></div>

                {totalVotes > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm"><span className="text-green-400">✅ {proposal.yesVotes.toString()}</span><span className="text-red-400">❌ {proposal.noVotes.toString()}</span></div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden flex">
                      <div className="h-full bg-green-500 transition-all" style={{ width: `${yesPercent}%` }} />
                      <div className="h-full bg-red-500 transition-all" style={{ width: `${100-yesPercent}%` }} />
                    </div>
                  </div>
                )}

                {hasVoted && <div className="text-center text-sm text-gray-500">You already voted</div>}
                {active && isMember && !hasVoted && (
                  <div className="flex gap-2">
                    <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "vote", args: [BigInt(viewId), true] })} disabled={busy} className="flex-1 py-2.5 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":"✅ Yes"}</button>
                    <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "vote", args: [BigInt(viewId), false] })} disabled={busy} className="flex-1 py-2.5 bg-red-500 text-white font-bold rounded-xl hover:bg-red-400 disabled:opacity-40">{busy?"...":"❌ No"}</button>
                  </div>
                )}
                {ended && passed && !proposal.executed && (
                  <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "execute", args: [BigInt(viewId)] })} disabled={busy} className="w-full py-3 bg-violet-500 text-white font-bold rounded-xl hover:bg-violet-400 disabled:opacity-40">{busy?"...":"⚡ Execute Proposal"}</button>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">
        Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">Arc Network</a>
      </footer>
    </div>
  );
}
