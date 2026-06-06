// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ArcDAO {
    struct Proposal {
        address creator;
        string title;
        string description;
        address recipient;
        uint256 amount;
        uint256 yesVotes;
        uint256 noVotes;
        uint256 endTime;
        bool executed;
        uint256 createdAt;
    }

    mapping(address => uint256) public shares;
    uint256 public totalShares;
    Proposal[] public proposals;
    mapping(uint256 => mapping(address => bool)) public voted;

    event Joined(address indexed member, uint256 shares);
    event ProposalCreated(uint256 indexed id, string title, uint256 amount);
    event Voted(uint256 indexed id, address voter, bool support);
    event ProposalExecuted(uint256 indexed id, address recipient, uint256 amount);

    function join() external payable {
        require(msg.value > 0, "Send USDC to join");
        shares[msg.sender] += msg.value;
        totalShares += msg.value;
        emit Joined(msg.sender, msg.value);
    }

    function propose(string calldata title, string calldata desc, address recipient, uint256 amount, uint256 durationHours) external {
        require(shares[msg.sender] > 0, "Not a member");
        require(amount <= address(this).balance, "Exceeds treasury");
        require(durationHours > 0 && durationHours <= 168, "1-168 hours");
        proposals.push(Proposal(msg.sender, title, desc, recipient, amount, 0, 0, block.timestamp + durationHours * 1 hours, false, block.timestamp));
        emit ProposalCreated(proposals.length - 1, title, amount);
    }

    function vote(uint256 id, bool support) external {
        Proposal storage p = proposals[id];
        require(shares[msg.sender] > 0, "Not a member");
        require(block.timestamp < p.endTime, "Voting ended");
        require(!voted[id][msg.sender], "Already voted");
        voted[id][msg.sender] = true;
        uint256 weight = shares[msg.sender];
        if (support) p.yesVotes += weight; else p.noVotes += weight;
        emit Voted(id, msg.sender, support);
    }

    function execute(uint256 id) external {
        Proposal storage p = proposals[id];
        require(block.timestamp >= p.endTime, "Voting ongoing");
        require(!p.executed, "Already executed");
        require(p.yesVotes > p.noVotes, "Did not pass");
        require(p.amount <= address(this).balance, "Insufficient treasury");
        p.executed = true;
        (bool ok,) = payable(p.recipient).call{value: p.amount}("");
        require(ok, "Transfer failed");
        emit ProposalExecuted(id, p.recipient, p.amount);
    }

    function treasury() external view returns (uint256) { return address(this).balance; }
    function getProposal(uint256 id) external view returns (Proposal memory) { return proposals[id]; }
    function totalProposals() external view returns (uint256) { return proposals.length; }
    function isMember(address user) external view returns (bool) { return shares[user] > 0; }
}
